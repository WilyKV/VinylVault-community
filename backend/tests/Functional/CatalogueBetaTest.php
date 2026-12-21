<?php

declare(strict_types=1);

namespace App\Tests\Functional;

use App\Command\ImportCatalogueDiscogsCc0Command;
use App\Command\ImportCatalogueDiscogsDumpCommand;
use App\Command\ImportCatalogueMusicBrainzCommand;
use App\Controller\Api\Collection\CatalogueController;
use App\DTO\Request\CatalogueContributionRequest;
use App\DTO\Request\CatalogueRedemptionRequest;
use App\DTO\Request\CreateVinylRequest;
use App\Entity\User;
use App\Entity\Vinyl;
use App\Enum\SubscriptionTier;
use App\Repository\CatalogueRepository;
use App\Service\CatalogueImportBatch;
use App\Service\CataloguePilot;
use App\Service\Subscription\CatalogueWallet;
use App\Service\Subscription\PlanResolverService;
use App\Service\VinylService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Component\Console\Tester\CommandTester;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

final class CatalogueBetaTest extends KernelTestCase
{
    private EntityManagerInterface $em;

    private CatalogueRepository $catalogue;

    private PlanResolverService $plans;

    private User $contributor;

    protected function setUp(): void
    {
        self::bootKernel();
        $container = self::getContainer();
        $this->em = $container->get(EntityManagerInterface::class);
        $this->catalogue = $container->get(CatalogueRepository::class);
        $this->plans = $container->get(PlanResolverService::class);
        $this->em->getConnection()->beginTransaction();

        $this->contributor = new User();
        $this->contributor->setEmail('catalogue-'.bin2hex(random_bytes(5)).'@example.test');
        $this->contributor->setPassword('unused');
        $this->em->persist($this->contributor);
        $this->em->flush();
    }

    protected function tearDown(): void
    {
        $this->em->getConnection()->rollBack();
        parent::tearDown();
    }

    public function testPendingAndRejectedContributionsAreNeverSearchable(): void
    {
        $edition = new CatalogueContributionRequest('Artiste bêta', 'Premier disque', null, 1982, 'Label test');
        $contributorId = (int) $this->contributor->getId();
        $id = $this->catalogue->submit($contributorId, $edition->metadata(), null, null);
        self::assertSame($id, $this->catalogue->submit($contributorId, $edition->metadata(), null, null));
        self::assertSame([], $this->catalogue->search('Premier disque', null));
        self::assertSame(1, $this->catalogue->progress($contributorId)['pending']);
        $this->catalogue->moderate($id, false);
        self::assertSame([], $this->catalogue->search('Premier disque', null));
        self::assertSame(1, $this->catalogue->progress($contributorId)['rejected']);
    }

    public function testBrowseUsesPublishedGenresAndCountsDistinctOwnedCollections(): void
    {
        $id = (int) $this->contributor->getId();
        $edition = new CatalogueContributionRequest('Artiste du test', 'Édition de découverte', genre: 'Jazz');
        $contribution = $this->catalogue->submit($id, $edition->metadata(), null, null);
        $this->catalogue->moderate($contribution, true);
        self::assertTrue($this->catalogue->seedDiscogsCc0(
            (new CatalogueContributionRequest('Artiste du test', 'Édition du registre privé', year: 2001))->metadata(),
            987654321,
        ));
        $matches = $this->catalogue->search('découverte Jazz', null, independentOnly: true);
        self::assertCount(1, $matches);
        [$release] = $matches;

        $recent = $this->catalogue->browse('', 'Jazz', 'recent', 1);
        self::assertSame(1, $recent['total']);
        self::assertSame([['name' => 'Jazz', 'count' => 1]], $recent['genres']);
        self::assertSame([$release['id']], array_column($recent['releases'], 'id'));
        self::assertSame([], $this->catalogue->browse('', '__none__', 'all', 1)['releases']);
        self::assertSame([], $this->catalogue->browse('', '', 'popular', 1)['releases']);

        $service = self::getContainer()->get(VinylService::class);
        $request = new CreateVinylRequest($release['title'], $release['artist'], catalogueReleaseId: $release['id']);
        $saved = $service->createVinyl($this->contributor, $request, skipDeezer: true);
        self::assertSame($release['id'], $saved->getCatalogueReleaseId());
        $service->createVinyl($this->contributor, $request, skipDeezer: true);
        $service->createVinyl($this->contributor, new CreateVinylRequest('Édition du registre privé', 'Artiste du test'), skipDeezer: true);

        $popular = $this->catalogue->browse('', '', 'popular', 1);
        self::assertSame([$release['id']], array_column($popular['releases'], 'id'));
        self::assertSame(1, $popular['releases'][0]['collectionCount']);

        $change = new CatalogueContributionRequest($release['artist'], $release['title'], genre: 'Blues');
        $correction = $this->catalogue->submit($id, $change->metadata(), $release['id'], $release['revision']);
        $this->catalogue->moderate($correction, true);
        self::assertSame([], $this->catalogue->browse('', 'Jazz', 'all', 1)['releases']);
        self::assertSame([$release['id']], array_column($this->catalogue->browse('', 'Blues', 'all', 1)['releases'], 'id'));

        $clear = new CatalogueContributionRequest($release['artist'], $release['title'], clearGenre: true);
        $removeGenre = $this->catalogue->submit($id, $clear->metadata(), $release['id'], $release['revision'] + 1);
        $this->catalogue->moderate($removeGenre, true);
        self::assertSame([], $this->catalogue->browse('', 'Blues', 'all', 1)['releases']);
        self::assertSame([$release['id']], array_column($this->catalogue->browse('', '__none__', 'all', 1)['releases'], 'id'));
    }

    public function testApprovalLinksExistingCollectionEntriesWithOrWithoutBarcode(): void
    {
        $owner = (int) $this->contributor->getId();
        foreach (['0123456789012', null] as $barcode) {
            $title = $barcode ?? 'Sans code-barres';
            $entry = new Vinyl();
            $entry->setUser($this->contributor);
            $entry->setArtist('Artiste du test');
            $entry->setTitle($title);
            $entry->setBarcode($barcode);
            $this->em->persist($entry);
            $this->em->flush();

            $edition = new CatalogueContributionRequest('Artiste du test', $title, $barcode, noVisibleBarcode: null === $barcode);
            $contribution = $this->catalogue->submit($owner, $edition->metadata(), null, null);
            $this->catalogue->moderate($contribution, true);
            $this->em->refresh($entry);
            self::assertNotNull($entry->getCatalogueReleaseId());
        }

        self::assertSame([1, 1], array_column($this->catalogue->browse('', '', 'popular', 1)['releases'], 'collectionCount'));
    }

    public function testCatalogueMatchesEditionAndProtectsAReviewedCorrection(): void
    {
        $contributorId = (int) $this->contributor->getId();
        $edition = new CatalogueContributionRequest('Artiste bêta', 'Originale', '0123456789012', 1980, 'Label test', 'ABC-1');
        $id = $this->catalogue->submit($contributorId, $edition->metadata(), null, null);
        $this->catalogue->moderate($id, true);
        [$release] = $this->catalogue->search('', '0123456789012');
        self::assertSame('Originale', $release['title']);
        self::assertSame('ABC-1', $release['catalogueNumber']);
        self::assertFalse($this->catalogue->seedMusicBrainz(array_reverse($edition->metadata(), true), 'a12bbf3f-027d-40ac-9050-5d6be2cdf33a'));

        $correction = new CatalogueContributionRequest('Artiste bêta', 'Originale', '0123456789012', 1981, 'Label test', 'ABC-1');
        $oldCorrection = new CatalogueContributionRequest('Artiste bêta', 'Édition originale', '0123456789012', 1980, 'Label test', 'ABC-1');
        $approved = $this->catalogue->submit($contributorId, $correction->metadata(), $release['id'], $release['revision']);
        $stale = $this->catalogue->submit($contributorId, $oldCorrection->metadata(), $release['id'], $release['revision']);
        $this->catalogue->moderate($approved, true);
        [$corrected] = $this->catalogue->search('Artiste Originale', null);
        self::assertSame(1981, $corrected['year']);
        self::assertSame(2, $corrected['revision']);

        $this->expectException(ConflictHttpException::class);
        $this->catalogue->moderate($stale, true);
    }

    public function testCreditsCanBeSavedAndSpentOnConsecutivePasses(): void
    {
        $contributorId = (int) $this->contributor->getId();
        $this->contributor->setDisplayName('Disques récompense');
        $this->em->flush();
        $evidence = ['jpeg' => 'proof', 'shopPriceCents' => 1990, 'shopName' => 'Disquaire test', 'observedAt' => '2026-12-13 12:00:00'];
        for ($i = 1; $i <= 32; ++$i) {
            $barcode = \sprintf('012345678%04d', $i);
            $record = 1 === $i
                ? new CatalogueContributionRequest('Artiste récompense', 'Édition de test '.$i, $barcode, 1990, 'Label test', 'REF-1', editionCountry: 'France', recordSize: 12)
                : new CatalogueContributionRequest('Artiste récompense', 'Édition de test '.$i, $barcode);
            $id = $this->catalogue->submit($contributorId, $record->metadata(), null, null, $evidence);
            $this->catalogue->moderate($id, true);
            if (1 === $i) {
                self::assertSame(10, $this->catalogue->progress($contributorId)['profilePoints']);
            }
        }

        $wallet = self::getContainer()->get(CatalogueWallet::class);
        $progress = $this->catalogue->progress($contributorId);
        self::assertSame(160, $progress['creditsEarned']);
        self::assertSame([], $this->catalogue->leaderboard());
        $this->contributor->setCataloguePublicProfile(true);
        $this->em->flush();

        $request = new CatalogueRedemptionRequest('standard', 1, 'f8a69fa7-1b3d-4c72-85db-5f595e379aa8');
        $wallet->redeem($this->contributor, $request);
        $wallet->redeem($this->contributor, $request);
        $wallet->redeem($this->contributor, new CatalogueRedemptionRequest('premium', 1, '1730fd73-0f75-4429-94b6-4220ae7a54dd'));
        $status = $wallet->status($this->contributor, $progress['creditsEarned']);
        self::assertSame(10, $status['creditsAvailable']);
        self::assertSame(150, $status['creditsSpent']);
        self::assertSame(['standard', 'premium'], array_column($status['periods'], 'plan'));
        self::assertSame($status['periods'][0]['endsAt'], $status['periods'][1]['startsAt']);
        self::assertSame('free', $this->contributor->getSubscriptionTierRaw());
        self::assertSame(SubscriptionTier::STANDARD, $this->plans->getUserTier($this->contributor));
        self::assertSame([['name' => 'Disques récompense', 'points' => 165, 'discoveries' => 32]], $this->catalogue->leaderboard());

        $this->expectException(ConflictHttpException::class);
        $wallet->redeem($this->contributor, new CatalogueRedemptionRequest('standard', 3, '8438060a-be52-4f3e-b432-edb88acff6e2'));
    }

    public function testProofIsOnlyAvailableWhilePendingAndCompletionGivesPoints(): void
    {
        $contributorId = (int) $this->contributor->getId();
        $edition = new CatalogueContributionRequest('Artiste compléments', 'Disque découvert', '0123456770008', catalogueNumber: 'REF-2', recordSize: 7);
        $evidence = ['jpeg' => 'proof', 'shopPriceCents' => 1990, 'shopName' => 'Disquaire test', 'observedAt' => '2026-12-13 12:00:00'];
        $id = $this->catalogue->submit($contributorId, $edition->metadata(), null, null, $evidence);
        $duplicate = new CatalogueContributionRequest('Artiste compléments', 'Même code, autre titre', '123456770008');
        $pendingDuplicate = $this->catalogue->submit($contributorId, $duplicate->metadata(), null, null, $evidence);
        self::assertSame('proof', $this->catalogue->coverEvidence($id));
        self::assertTrue($this->catalogue->pending(0)[0]['eligibleForCredit']);
        $this->catalogue->moderate($id, true);
        self::assertNull($this->catalogue->coverEvidence($id));
        [$release] = $this->catalogue->search('', '123456770008');
        self::assertSame(1990, $release['shopPriceCents']);
        self::assertSame(7, $release['recordSize']);
        self::assertArrayNotHasKey('jpeg', $release);
        $editor = (new User())->setEmail('catalogue-editor-'.bin2hex(random_bytes(5)).'@example.test')->setPassword('unused');
        $this->em->persist($editor);
        $this->em->flush();
        $editorId = (int) $editor->getId();
        $update = new CatalogueContributionRequest($release['artist'], $release['title'], $release['barcode'], 1989, 'Label ajouté', editionCountry: 'France');
        $correction = $this->catalogue->submit($editorId, $update->metadata(), $release['id'], $release['revision']);
        $this->catalogue->moderate($correction, true);
        $this->catalogue->moderate($correction, true);
        [$updated] = $this->catalogue->search('', '123456770008');
        self::assertSame('France', $updated['editionCountry']);
        self::assertSame('REF-2', $updated['catalogueNumber']);
        self::assertSame(7, $updated['recordSize']);
        self::assertSame(5, $this->catalogue->progress($contributorId)['creditsEarned']);
        self::assertSame(7, $this->catalogue->progress($contributorId)['profilePoints']);
        self::assertSame(0, $this->catalogue->progress($editorId)['creditsEarned']);
        self::assertSame(3, $this->catalogue->progress($editorId)['profilePoints']);

        $this->expectException(ConflictHttpException::class);
        $this->catalogue->moderate($pendingDuplicate, true);
    }

    public function testDeclaredAbsenceAllowsCompletionPointsButNoDiscoveryCredits(): void
    {
        $user = (int) $this->contributor->getId();
        $edition = new CatalogueContributionRequest('Artiste test', 'Pressage original', year: 1974, label: 'Test', noVisibleBarcode: true);
        $evidence = ['jpeg' => 'proof', 'shopPriceCents' => 1990, 'shopName' => 'Disquaire', 'observedAt' => '2026-12-13 12:00:00'];
        $id = $this->catalogue->submit($user, $edition->metadata(), null, null, $evidence);
        $pending = $this->catalogue->pending(0)[0];
        self::assertTrue($pending['noVisibleBarcode']);
        self::assertFalse($pending['eligibleForCredit']);
        self::assertSame(0, $this->catalogue->progress($user)['profilePoints']);
        $this->catalogue->moderate($id, true);
        self::assertSame(2, $this->catalogue->progress($user)['profilePoints']);
        self::assertSame(0, $this->catalogue->progress($user)['creditsEarned']);
        self::assertNull($this->catalogue->search('Pressage original', null)[0]['barcode']);

        $this->expectException(ConflictHttpException::class);
        $this->catalogue->submit($user, $edition->metadata(), null, null, $evidence);
    }

    public function testNewSubmissionRequiresEvidence(): void
    {
        $container = self::getContainer();
        $controller = new CatalogueController($this->catalogue, $container->get(CatalogueWallet::class), $this->em, new CataloguePilot($this->em->getConnection(), true, false), $container->get('serializer'), $container->get('validator'));
        $controller->setContainer($container);
        $body = json_encode(['artist' => 'Artiste', 'title' => 'Titre', 'barcode' => '0123456770008', 'shopPriceCents' => 1990, 'shopName' => 'Disquaire test', 'original' => true], \JSON_THROW_ON_ERROR);
        $response = $controller->contribute(new Request([], ['metadata' => $body]), $this->contributor);
        self::assertSame(422, $response->getStatusCode());
        self::assertSame(0, $this->catalogue->progress((int) $this->contributor->getId())['pending']);
    }

    public function testPilotSwitchPersistsAndOnlyActivatesOptedInAccounts(): void
    {
        $db = $this->em->getConnection();
        $pilot = new CataloguePilot($db, false, false);
        $private = new CataloguePilot($db, false, true);
        $contributorId = (int) $this->contributor->getId();
        self::assertFalse($pilot->isEnabled());
        $pilot->setEnabled(true, $contributorId);
        self::assertTrue((new CataloguePilot($db, false, false))->isEnabled());
        self::assertFalse($pilot->isEnabledFor($this->contributor));
        $this->contributor->setCatalogueBetaTester(true);
        self::assertTrue($pilot->isEnabledFor($this->contributor));
        $pilot->setEnabled(false, $contributorId);
        self::assertFalse($pilot->isEnabled());
        self::assertFalse($pilot->isEnabledFor($this->contributor));
        self::assertTrue($this->contributor->isCatalogueBetaTester());
        self::assertTrue($private->usesIndependentCatalogue());
    }

    public function testLeavingTheBetaKeepsTheExistingDiscogsLink(): void
    {
        $container = self::getContainer();
        $pilot = new CataloguePilot($this->em->getConnection(), false, false);
        $controller = new CatalogueController($this->catalogue, $container->get(CatalogueWallet::class), $this->em, $pilot, $container->get('serializer'), $container->get('validator'));
        $controller->setContainer($container);
        $pilot->setEnabled(true, (int) $this->contributor->getId());
        $this->contributor->setCatalogueBetaTester(true);
        $this->contributor->setDiscogsAccessToken('stored-test-token');
        $this->contributor->setDiscogsAccessTokenSecret('stored-test-secret');
        $this->em->flush();

        $response = $controller->status($this->contributor);
        $status = json_decode((string) $response->getContent(), true, flags: \JSON_THROW_ON_ERROR);
        self::assertTrue($status['enabled']);
        self::assertTrue($status['discogsLinked']);
        self::assertTrue($response->headers->hasCacheControlDirective('no-store'));

        $response = $controller->updateMembership(new Request(content: '{"joined":false}'), $this->contributor);
        $status = json_decode((string) $response->getContent(), true, flags: \JSON_THROW_ON_ERROR);
        self::assertFalse($status['enabled']);
        self::assertFalse($status['joined']);
        self::assertTrue($status['discogsLinked']);
        self::assertFalse($pilot->usesIndependentCatalogue($this->contributor));
    }

    public function testRegistryImportProjectsOnlyFactualMetadataAndCanBeRetried(): void
    {
        $registry = self::getContainer()->get('doctrine.dbal.registry_connection');
        $registry->executeStatement('CREATE TEMPORARY TABLE vinyl_record (id INT PRIMARY KEY, discogs_id INT DEFAULT NULL, artist VARCHAR(255), title VARCHAR(255), barcode VARCHAR(30), year INT, label VARCHAR(255), cover_url VARCHAR(255), metadata JSON)');
        $registry->insert('vinyl_record', ['id' => 1, 'discogs_id' => 45678, 'artist' => 'Artiste du registre', 'title' => 'Disque historique', 'barcode' => '0 123456 780003', 'year' => 1993, 'label' => 'Label du registre', 'cover_url' => 'https://example.test/cover.jpg', 'metadata' => '{"marketplace_price": 29.99}']);
        $registry->insert('vinyl_record', ['id' => 2, 'artist' => 'Artiste privé', 'title' => 'Disque historique privé']);

        try {
            $tester = new CommandTester(new ImportCatalogueDiscogsCc0Command($registry, $this->catalogue));
            self::assertSame(0, $tester->execute([]));
            self::assertSame([], $this->catalogue->search('Disque historique', null));
            self::assertSame(0, $tester->execute(['--apply' => true]));
            self::assertSame(0, $tester->execute(['--apply' => true]));
            $stored = $this->catalogue->search('Disque historique', null);
            self::assertCount(1, $stored);
            self::assertSame('discogs_cc0', $stored[0]['source']);
            self::assertSame('45678', $stored[0]['sourceReference']);
            self::assertSame('0123456780003', $stored[0]['barcode']);
            self::assertSame('Label du registre', $stored[0]['label']);
            self::assertNull($stored[0]['shopPriceCents']);
            self::assertArrayNotHasKey('coverUrl', $stored[0]);
            self::assertSame([], $this->catalogue->search('Disque historique', null, independentOnly: true));
        } finally {
            $registry->executeStatement('DROP TEMPORARY TABLE vinyl_record');
        }
    }

    public function testImportsKeepOneEditionAndPreserveApprovedChangesDuringRefresh(): void
    {
        $metadata = (new CatalogueContributionRequest('Artiste synchronisé', 'Édition synchronisée', '0123456700871', 1980, 'Label test', 'TEST-1', genre: 'Jazz'))->metadata();
        $discogs = '100120';
        $musicbrainz = '0e094777-988f-4f75-b244-62f41049072e';
        self::assertSame('inserted', $this->catalogue->importEdition($metadata, 'discogs_dump', $discogs));
        self::assertSame('linked', $this->catalogue->importEdition($metadata, 'musicbrainz', $musicbrainz));
        self::assertSame('unchanged', $this->catalogue->importEdition($metadata, 'musicbrainz', $musicbrainz));
        self::assertSame('ambiguous', $this->catalogue->importEdition(array_replace($metadata, ['year' => 1995]), 'musicbrainz', '2241da04-06be-47fd-a017-1b4cb39243f8'));
        $unpublishedBarcode = '0123456700872';
        self::assertSame('ambiguous', $this->catalogue->importEdition(array_replace($metadata, ['barcode' => $unpublishedBarcode]), 'musicbrainz', 'b07817eb-2f0f-40c3-83fd-b8b5a88e8584', $discogs));
        self::assertFalse($this->em->getConnection()->fetchOne('SELECT 1 FROM catalogue_known_barcode WHERE code = ?', [CatalogueRepository::canonicalBarcode($unpublishedBarcode)]));

        $updated = array_replace($metadata, ['genre' => 'Soul']);
        self::assertSame('updated', $this->catalogue->importEdition($updated, 'discogs_dump', $discogs));
        $releases = $this->catalogue->search('', '0123456700871', independentOnly: true);
        self::assertCount(1, $releases);
        $release = $releases[0];
        self::assertSame('Soul', $release['genre']);
        $candidate = $this->catalogue->submit((int) $this->contributor->getId(), array_replace($updated, ['genre' => 'Funk']), $release['id'], $release['revision']);
        $this->catalogue->moderate($candidate, true);

        self::assertSame('updated', $this->catalogue->importEdition(array_replace($metadata, ['genre' => 'Pop', 'year' => 1981]), 'discogs_dump', $discogs));
        $refreshed = $this->catalogue->search('', '0123456700871', independentOnly: true)[0];
        self::assertSame('Funk', $refreshed['genre']);
        self::assertSame(1981, $refreshed['year']);
    }

    public function testOfficialDiscogsExportIsVisibleInTheIndependentCatalogueAndCanBeRetried(): void
    {
        $file = tempnam(sys_get_temp_dir(), 'vv-discogs-');
        self::assertNotFalse($file);
        $gzipFile = $file.'.gz';
        $xml = <<<'XML'
            <releases>
              <release id="100">
                <title>Édition Discogs officielle</title>
                <artists><artist><name>Crédit de base</name><anv>Crédit imprimé</anv></artist></artists>
                <country>France</country><released>1985-04-02</released>
                <labels><label name="Label test" catno="FR-99"/></labels>
                <formats><format name="Vinyl"/></formats><genres><genre>Jazz</genre></genres>
                <identifiers><identifier type="Barcode" value="0 123456 780003"/></identifiers>
                <images><image uri="https://example.test/cover.jpg"/></images>
              </release>
              <release id="101">
                <title>Version CD Discogs officielle</title><artists><artist><name>Autre artiste</name></artist></artists>
                <country>France</country><formats><format name="CD"/></formats>
              </release>
              <release id="102">
                <title>Version britannique Discogs officielle</title><artists><artist><name>Autre artiste</name></artist></artists>
                <country>UK</country><formats><format name="Vinyl"/></formats>
              </release>
            </releases>
            XML;
        file_put_contents($gzipFile, gzencode($xml));

        try {
            $tester = new CommandTester(new ImportCatalogueDiscogsDumpCommand($this->catalogue));
            $input = ['file' => $gzipFile, '--country' => 'France'];
            self::assertSame(0, $tester->execute($input));
            self::assertSame([], $this->catalogue->search('Discogs officielle', null, independentOnly: true));

            self::assertSame(0, $tester->execute($input + ['--apply' => true]));
            self::assertSame(0, $tester->execute($input + ['--apply' => true]));
            $entries = $this->catalogue->search('Discogs officielle', null, independentOnly: true);
            self::assertCount(1, $entries);
            self::assertSame('discogs_dump', $entries[0]['source']);
            self::assertSame('100', $entries[0]['sourceReference']);
            self::assertSame('0123456780003', $entries[0]['barcode']);
            self::assertSame('Crédit imprimé', $entries[0]['artist']);
            self::assertSame('FR-99', $entries[0]['catalogueNumber']);
            self::assertSame('Jazz', $entries[0]['genre']);
            self::assertArrayNotHasKey('coverUrl', $entries[0]);
        } finally {
            unlink($file);
            unlink($gzipFile);
        }
    }

    public function testLimitedSyncPrioritizesRecentEditionsAndStillRefreshesKnownOnes(): void
    {
        $known = (new CatalogueContributionRequest('Artiste source', 'Édition connue', null, 1982, 'Label test', 'TEST-7'))->metadata();
        self::assertSame('inserted', $this->catalogue->importEdition($known, 'discogs_dump', '100140'));

        $batch = new CatalogueImportBatch($this->catalogue, 'discogs_dump', true, 1, false, 2025);
        $batch->accept(array_replace($known, ['title' => 'Édition ancienne à reprendre']), '100141');
        $batch->accept(array_replace($known, ['title' => 'Édition récente en priorité', 'year' => 2026]), '100142');
        $batch->accept(array_replace($known, ['genre' => 'Jazz']), '100140');
        $batch->finish();

        self::assertSame([], $this->catalogue->search('Édition ancienne à reprendre', null, independentOnly: true));
        self::assertCount(1, $this->catalogue->search('Édition récente en priorité', null, independentOnly: true));
        self::assertSame('Jazz', $this->catalogue->search('Édition connue', null, independentOnly: true)[0]['genre']);
        self::assertStringContainsString('Deferred additions: 1.', $batch->summary());
    }

    public function testLegacyRecordsDoNotKeepIndependentEditionsOutOfThePilot(): void
    {
        $contributorId = (int) $this->contributor->getId();
        $evidence = ['jpeg' => 'proof', 'shopPriceCents' => 1990, 'shopName' => 'Disquaire test', 'observedAt' => '2026-12-13 12:00:00'];
        $community = (new CatalogueContributionRequest('Artiste indépendant', 'Édition communautaire', '0123456700871'))->metadata();
        $musicBrainz = (new CatalogueContributionRequest('Artiste indépendant', 'Édition MusicBrainz', '0123456700872'))->metadata();
        self::assertTrue($this->catalogue->seedDiscogsCc0($community, 145678));
        self::assertTrue($this->catalogue->seedDiscogsCc0($musicBrainz, 145679));
        self::assertSame([], $this->catalogue->search('Artiste indépendant', null, independentOnly: true));

        $id = $this->catalogue->submit($contributorId, $community, null, null, $evidence, independentOnly: true);
        $this->catalogue->moderate($id, true);
        self::assertSame(0, $this->catalogue->progress($contributorId)['creditsEarned']);
        self::assertTrue($this->catalogue->seedMusicBrainz($musicBrainz, '4b9f1ade-d305-4bbc-a1c1-3bdac30a37ec'));
        $visible = $this->catalogue->search('Artiste indépendant', null, independentOnly: true);
        self::assertEqualsCanonicalizing(['community', 'musicbrainz'], array_column($visible, 'source'));
    }

    public function testMusicBrainzImportUsesOnlyVinylMetadataAndCanBeRetried(): void
    {
        $file = tempnam(sys_get_temp_dir(), 'vv-catalogue-');
        self::assertNotFalse($file);
        $release = [
            'id' => '838e1a34-f4e2-4c36-abf3-d745a9432abb',
            'title' => 'Édition CC0 de test',
            'artist-credit' => [['name' => 'Artiste CC0']],
            'country' => 'FR',
            'date' => '1982-05-01',
            'barcode' => '0123456789005',
            'label-info' => [['label' => ['name' => 'Label test'], 'catalog-number' => 'CAT-1']],
            'media' => [['format' => '12" Vinyl']],
            'cover-art-archive' => ['artwork' => true],
        ];
        $cd = array_replace($release, ['title' => 'CD CC0 de test', 'media' => [['format' => 'CD']]]);
        file_put_contents($file, json_encode($cd, \JSON_THROW_ON_ERROR)."\n".json_encode($release, \JSON_THROW_ON_ERROR)."\n");

        try {
            $tester = new CommandTester(new ImportCatalogueMusicBrainzCommand($this->catalogue, true));
            self::assertSame(0, $tester->execute(['file' => $file, '--country' => 'FR', '--dry-run' => true]));
            self::assertSame([], $this->catalogue->search('Édition CC0', null));
            self::assertSame(0, $tester->execute(['file' => $file, '--country' => 'FR']));
            self::assertSame(0, $tester->execute(['file' => $file, '--country' => 'FR']));
            $stored = $this->catalogue->search('CC0 de test', null);
            self::assertCount(1, $stored);
            self::assertSame('musicbrainz', $stored[0]['source']);
            self::assertSame($release['id'], $stored[0]['sourceReference']);
            self::assertSame(1982, $stored[0]['year']);
            self::assertArrayNotHasKey('coverUrl', $stored[0]);
        } finally {
            unlink($file);
        }
    }
}

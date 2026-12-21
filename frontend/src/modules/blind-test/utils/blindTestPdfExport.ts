import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { BlindTest, BlindTestPlayerGuess } from '@/shared/types/blindTest';

interface JsPDFWithAutoTable extends jsPDF {
  lastAutoTable: { finalY: number };
}

type RGB = [number, number, number];

const GOLD: RGB = [245, 158, 11];
const SILVER: RGB = [148, 163, 184];
const BRONZE: RGB = [234, 88, 12];
const PURPLE: RGB = [168, 85, 247];
const DARK_BG: RGB = [15, 15, 30];
const CARD_BG: RGB = [30, 30, 55];
const TEXT_WHITE: RGB = [255, 255, 255];
const TEXT_MUTED: RGB = [148, 163, 184];

export function generateBlindTestPDF(blindTest: BlindTest) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' }) as JsPDFWithAutoTable;
  const pageWidth = doc.internal.pageSize.getWidth();

  // Background
  doc.setFillColor(...DARK_BG);
  doc.rect(0, 0, pageWidth, doc.internal.pageSize.getHeight(), 'F');

  let y = 20;

  // Header
  doc.setFillColor(...CARD_BG);
  doc.roundedRect(15, y - 5, pageWidth - 30, 35, 4, 4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(...TEXT_WHITE);
  doc.text(blindTest.name, pageWidth / 2, y + 8, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...TEXT_MUTED);

  const gameModeName = blindTest.gameMode === 'solo' ? 'Solo' : blindTest.gameMode === 'shared' ? 'Partage' : 'Freestyle';
  const date = new Date(blindTest.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  doc.text(`${date}  •  Mode ${gameModeName}  •  ${blindTest.currentRound} manche${blindTest.currentRound > 1 ? 's' : ''}`, pageWidth / 2, y + 18, { align: 'center' });

  y += 40;

  const ranking = Object.entries(blindTest.scores)
    .sort(([, a], [, b]) => b - a)
    .map(([team, score], index) => ({ team, score, rank: index + 1 }));

  // Podium (top 3)
  if (ranking.length > 0 && blindTest.gameMode !== 'freestyle') {
    y += 5;

    // Podium title
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(...GOLD);
    doc.text('PODIUM', pageWidth / 2, y, { align: 'center' });
    y += 10;

    const podiumWidth = 50;
    const podiumGap = 5;
    const totalPodiumWidth = Math.min(ranking.length, 3) * podiumWidth + (Math.min(ranking.length, 3) - 1) * podiumGap;
    const startX = (pageWidth - totalPodiumWidth) / 2;

    const podiumColors = [GOLD, SILVER, BRONZE];
    const podiumHeights = [40, 32, 26];
    const podiumLabels = ['1er', '2eme', '3eme'];

    for (let i = 0; i < Math.min(ranking.length, 3); i++) {
      const entry = ranking[i];
      const x = startX + i * (podiumWidth + podiumGap);
      const h = podiumHeights[i];
      const color = podiumColors[i];
      const topY = y + (40 - h);

      // Podium block
      doc.setFillColor(...color);
      doc.roundedRect(x, topY, podiumWidth, h, 3, 3, 'F');

      // Rank label
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(...DARK_BG);
      doc.text(podiumLabels[i], x + podiumWidth / 2, topY + 10, { align: 'center' });

      // Team name
      doc.setFontSize(10);
      doc.setTextColor(...DARK_BG);
      const teamName = entry.team.length > 12 ? entry.team.slice(0, 11) + '...' : entry.team;
      doc.text(teamName, x + podiumWidth / 2, topY + 18, { align: 'center' });

      // Score
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text(`${entry.score}`, x + podiumWidth / 2, topY + 28, { align: 'center' });

      // Players
      const players = blindTest.players[entry.team] || [];
      if (players.length > 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(...DARK_BG);
        const playerText = players.map(p => typeof p === 'string' ? p : p.name).join(', ');
        const truncated = playerText.length > 20 ? playerText.slice(0, 18) + '...' : playerText;
        doc.text(truncated, x + podiumWidth / 2, topY + h - 3, { align: 'center' });
      }
    }

    y += 50;
  }

  // Full ranking table
  if (ranking.length > 0 && blindTest.gameMode !== 'freestyle') {
    y += 5;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...TEXT_WHITE);
    doc.text('Classement complet', pageWidth / 2, y, { align: 'center' });
    y += 5;

    const tableBody = ranking.map((entry) => {
      const players = (blindTest.players[entry.team] || []).map(p => typeof p === 'string' ? p : p.name).join(', ');
      return [`#${entry.rank}`, entry.team, players || '-', `${entry.score} pts`];
    });

    autoTable(doc, {
      startY: y,
      head: [['Pos.', 'Equipe', 'Joueurs', 'Score']],
      body: tableBody,
      margin: { left: 20, right: 20 },
      theme: 'plain',
      styles: {
        fillColor: [25, 25, 50] as RGB,
        textColor: TEXT_WHITE,
        fontSize: 10,
        cellPadding: 4,
        lineColor: [50, 50, 80] as RGB,
        lineWidth: 0.1,
      },
      headStyles: {
        fillColor: PURPLE,
        textColor: TEXT_WHITE,
        fontStyle: 'bold',
        fontSize: 10,
      },
      alternateRowStyles: {
        fillColor: [35, 35, 65],
      },
      columnStyles: {
        0: { cellWidth: 18, halign: 'center', fontStyle: 'bold' },
        1: { cellWidth: 50 },
        2: { cellWidth: 'auto' },
        3: { cellWidth: 25, halign: 'right', fontStyle: 'bold' },
      },
    });

    y = doc.lastAutoTable.finalY + 10;
  }

  // Individual player stats from guesses
  const guesses: Record<string, Record<string, BlindTestPlayerGuess>> = blindTest.playerGuesses ?? {};
  const playerStatsMap: Record<string, { titles: number; artists: number; total: number; team: string }> = {};

  Object.values(guesses).forEach((roundGuesses: Record<string, BlindTestPlayerGuess>) => {
    Object.entries(roundGuesses).forEach(([key, guess]: [string, BlindTestPlayerGuess]) => {
      const [team] = key.split('::');
      if (!playerStatsMap[key]) {
        playerStatsMap[key] = { titles: 0, artists: 0, total: 0, team };
      }
      if (guess.foundTitle) {
        playerStatsMap[key].titles++;
        playerStatsMap[key].total += 0.5;
      }
      if (guess.foundArtist) {
        playerStatsMap[key].artists++;
        playerStatsMap[key].total += 0.5;
      }
    });
  });

  const sortedPlayerStats = Object.entries(playerStatsMap)
    .map(([key, stats]) => {
      const parts = key.split('::');
      return { name: parts.slice(1).join('::'), ...stats };
    })
    .sort((a, b) => b.total - a.total);

  if (sortedPlayerStats.length > 0) {
    // Check page space
    if (y + 30 > doc.internal.pageSize.getHeight() - 30) {
      doc.addPage();
      doc.setFillColor(...DARK_BG);
      doc.rect(0, 0, pageWidth, doc.internal.pageSize.getHeight(), 'F');
      y = 20;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...TEXT_WHITE);
    doc.text('Classement individuel', pageWidth / 2, y, { align: 'center' });
    y += 5;

    const playerTableBody = sortedPlayerStats.map((p, idx) => [
      `#${idx + 1}`, p.name, p.team, `${p.titles}`, `${p.artists}`, `${p.total} pts`,
    ]);

    autoTable(doc, {
      startY: y,
      head: [['Pos.', 'Joueur', 'Equipe', 'Titres', 'Artistes', 'Score']],
      body: playerTableBody,
      margin: { left: 20, right: 20 },
      theme: 'plain',
      styles: {
        fillColor: [25, 25, 50] as RGB,
        textColor: TEXT_WHITE,
        fontSize: 9,
        cellPadding: 3,
        lineColor: [50, 50, 80] as RGB,
        lineWidth: 0.1,
      },
      headStyles: {
        fillColor: [168, 85, 247] as RGB,
        textColor: TEXT_WHITE,
        fontStyle: 'bold',
        fontSize: 9,
      },
      alternateRowStyles: {
        fillColor: [35, 35, 65],
      },
      columnStyles: {
        0: { cellWidth: 15, halign: 'center', fontStyle: 'bold' },
        1: { cellWidth: 'auto' },
        2: { cellWidth: 35 },
        3: { cellWidth: 20, halign: 'center' },
        4: { cellWidth: 20, halign: 'center' },
        5: { cellWidth: 22, halign: 'right', fontStyle: 'bold' },
      },
    });

    y = doc.lastAutoTable.finalY + 10;
  }

  // Stats box
  doc.setFillColor(...CARD_BG);
  doc.roundedRect(20, y, pageWidth - 40, 20, 3, 3, 'F');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...TEXT_MUTED);

  const statsLeft = `Manches jouees : ${blindTest.currentRound} / ${blindTest.totalRounds}`;
  doc.text(statsLeft, 28, y + 8);

  if (blindTest.finishedAt) {
    const startDate = new Date(blindTest.createdAt);
    const endDate = new Date(blindTest.finishedAt);
    const durationMs = endDate.getTime() - startDate.getTime();
    const durationMin = Math.round(durationMs / 60000);
    doc.text(`Duree : ${durationMin} min`, 28, y + 15);
  }

  const teamsCount = blindTest.teams.length;
  doc.text(`${teamsCount} equipe${teamsCount > 1 ? 's' : ''}`, pageWidth - 28, y + 8, { align: 'right' });

  if (blindTest.timerSeconds) {
    doc.text(`Timer : ${blindTest.timerSeconds}s par manche`, pageWidth - 28, y + 15, { align: 'right' });
  }

  y += 28;

  // Footer
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 130);
  doc.text('Genere par VinylVault', pageWidth / 2, y, { align: 'center' });

  // Save
  const safeName = blindTest.name.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 30);
  doc.save(`blind-test-${safeName}.pdf`);
}

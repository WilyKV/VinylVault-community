import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import SubscriptionErrorModal from '@/shared/subscription/SubscriptionErrorModal';

it('keeps the release accessible when the collection quota is reached', () => {
  const onClose = vi.fn();
  render(
    <SubscriptionErrorModal
      isOpen
      errorType="collection_limit_reached"
      limit={50}
      discogsId={82570}
      message="Passez au Pass Passionné."
      onClose={onClose}
    />,
  );

  expect(screen.getByText(/limite de 50 vinyles/)).toHaveTextContent('Tu peux toujours rechercher des vinyles');
  expect(screen.getByRole('link', { name: 'Voir cette édition sur Discogs' }))
    .toHaveAttribute('href', 'https://www.discogs.com/release/82570');

  fireEvent.click(screen.getByRole('button', { name: 'Revenir à la fiche' }));
  expect(onClose).toHaveBeenCalledOnce();

  expect(screen.queryByRole('button', { name: 'Voir les offres' })).not.toBeInTheDocument();
});

it('uses the wishlist quota and omits the Discogs link for manually added records', () => {
  render(
    <SubscriptionErrorModal
      isOpen
      errorType="wishlist_limit_reached"
      limit={5}
      message=""
      onClose={vi.fn()}
    />,
  );

  expect(screen.getByText(/limite de 5 vinyles dans ta liste de souhaits/)).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Discogs/ })).not.toBeInTheDocument();
});

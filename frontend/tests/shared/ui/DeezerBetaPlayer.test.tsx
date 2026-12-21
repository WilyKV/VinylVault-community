import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DeezerBetaPlayer } from '@/shared/ui/DeezerBetaPlayer';

describe('DeezerBetaPlayer', () => {
  it('only loads the official widget after a track is requested', () => {
    render(<DeezerBetaPlayer suggestedLink="https://www.deezer.com/fr/track/3135556?utm_source=share" />);

    expect(screen.queryByTitle('Lecteur officiel Deezer')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Tester un extrait Deezer'));
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir le lecteur' }));

    expect(screen.getByTitle('Lecteur officiel Deezer')).toHaveAttribute('src', 'https://widget.deezer.com/widget/dark/track/3135556');

    fireEvent.click(screen.getByRole('button', { name: 'Fermer le lecteur' }));
    expect(screen.queryByTitle('Lecteur officiel Deezer')).not.toBeInTheDocument();
  });

  it('rejects links outside Deezer', () => {
    render(<DeezerBetaPlayer />);

    fireEvent.click(screen.getByText('Tester un extrait Deezer'));
    fireEvent.change(screen.getByLabelText('Adresse web d’un titre ou d’un album Deezer'), {
      target: { value: 'https://example.test/track/3135556' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir le lecteur' }));

    expect(screen.getByRole('alert')).toHaveTextContent('depuis deezer.com');
    expect(screen.queryByTitle('Lecteur officiel Deezer')).not.toBeInTheDocument();
  });
});

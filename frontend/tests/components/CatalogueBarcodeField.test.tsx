import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CatalogueBarcodeField } from '@/modules/collection/components/CatalogueBarcodeField';

const decode = vi.hoisted(() => vi.fn());
vi.mock('@zxing/browser', () => ({
  BrowserMultiFormatOneDReader: class { decodeFromStream = decode; },
}));

function Field() {
  const [value, setValue] = useState('0123456789012');
  const [confirmed, setConfirmed] = useState(false);
  return <CatalogueBarcodeField required value={value} confirmed={confirmed} onChange={(code, absent) => {
    setValue(code);
    setConfirmed(absent);
  }} />;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  decode.mockReset();
});

it('requires a code unless absence is explicitly certified', () => {
  render(<Field />);
  const field = screen.getByLabelText('Code-barres') as HTMLInputElement;
  const checkbox = screen.getByRole('checkbox') as HTMLInputElement;
  fireEvent.click(checkbox);
  expect(field.value).toBe('');
  expect(field.checkValidity()).toBe(true);
  fireEvent.click(checkbox);
  expect(field.checkValidity()).toBe(false);
  fireEvent.click(checkbox);
  fireEvent.change(field, { target: { value: '123' } });
  expect(checkbox.checked).toBe(false);
  expect(field.checkValidity()).toBe(false);
});

it('preserves leading zeros, clears certification and stops the camera on success', async () => {
  const stop = vi.fn();
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop }] }) } });
  decode.mockImplementation(async (_, __, accept) => {
    accept({ getText: () => 'invalid' });
    accept({ getText: () => '0012345678905' });
    return { stop: vi.fn() };
  });
  render(<Field />);
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByText('Scanner'));
  await waitFor(() => expect(stop).toHaveBeenCalled());
  expect((screen.getByLabelText('Code-barres') as HTMLInputElement).value).toBe('0012345678905');
  expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(false);
});

it('keeps the existing value when camera access is denied', async () => {
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: vi.fn().mockRejectedValue(new Error()) } });
  render(<Field />);
  fireEvent.click(screen.getByText('Scanner'));
  await screen.findByRole('alert');
  expect((screen.getByLabelText('Code-barres') as HTMLInputElement).value).toBe('0123456789012');
});

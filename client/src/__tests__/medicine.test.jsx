import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MedicineCheck } from '../MedicineCheck.jsx';

afterEach(cleanup);
const add = (label, value) => {
  fireEvent.change(screen.getByLabelText(`Add to ${label}`), { target: { value } });
  fireEvent.keyDown(screen.getByLabelText(`Add to ${label}`), { key: 'Enter' });
};

describe('/medicine-check', () => {
  it('says what it is not, before any input', () => {
    render(<MedicineCheck />);
    expect(screen.getByRole('note').textContent).toMatch(/Not medical advice.*14 fixed rules.*not a drug-interaction database.*doctor or pharmacist.*112/s);
    expect(screen.getByText('Add at least one medicine.')).toBeTruthy();
  });
  it('warns on a known hazard and clears', () => {
    render(<MedicineCheck />);
    add('medicines', 'Ibuprofen');
    add('medicines', 'warfarin');
    const out = screen.getByRole('region', { name: 'What the rules say' }) || document;
    expect(within(out).getByText('NSAID with anticoagulant (incl. warfarin + NSAID)')).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/eGFR/), { target: { value: '22' } });
    expect(within(out).getByText('NSAID with renal impairment')).toBeTruthy();
    expect(within(out).getAllByText('Critical').length).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: 'Clear everything' }));
    expect(screen.getByText('Add at least one medicine.')).toBeTruthy();
  });
  it('no warning is not called safe; unknown names, duplicates and empty input are explained', () => {
    render(<MedicineCheck />);
    add('medicines', 'paracetamol');
    expect(screen.getByText(/None of the 14 rules fired/).parentElement.textContent).toMatch(/does not mean this combination is safe/);
    expect(screen.getByText(/not a name these rules know/)).toBeTruthy();
    add('medicines', 'PARACETAMOL');
    expect(screen.getByRole('alert').textContent).toMatch(/already in the list/);
    add('medicines', '   ');
    expect(screen.getByRole('alert').textContent).toMatch(/Type a name first/);
    fireEvent.click(screen.getByRole('button', { name: 'Remove paracetamol' }));
    expect(screen.getByText('Add at least one medicine.')).toBeTruthy();
  });
  it('pasted markup stays text', () => {
    render(<MedicineCheck />);
    add('medicines', '<img src=x onerror=alert(1)>');
    expect(document.querySelector('img')).toBeNull();
  });
});

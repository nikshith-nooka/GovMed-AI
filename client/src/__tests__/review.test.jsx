// The review screens against a fake API (the real API is tested through wrangler dev in cloudflare/review.test.js).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { Review, ReviewerData, api } from '../Review.jsx';

const ITEMS = JSON.parse(readFileSync('cloudflare/review_items.json', 'utf8')).items.slice(0, 3);
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function fakeServer() {
  const state = { signedIn: false, ratings: {}, calls: [] };
  vi.stubGlobal('fetch', vi.fn(async (url, opts = {}) => {
    const path = url.replace('/api/review/', '');
    const body = opts.body ? JSON.parse(opts.body) : null;
    state.calls.push([opts.method || 'GET', path, body]);
    const ok = (d) => ({ ok: true, status: 200, json: async () => d });
    const no = (s, error) => ({ ok: false, status: s, json: async () => ({ error }) });
    if (path === 'me') return ok(state.signedIn ? { signed_in: true, reviewer_id: 'dr.a', role: 'physician', rated: Object.keys(state.ratings).length, total: 3 } : { signed_in: false });
    if (path === 'login') { if (body.password !== 'right password!') return no(401, 'That name and password do not match.'); state.signedIn = true; return ok({}); }
    if (path === 'signup') return no(403, 'That invite code is not right.');
    if (path === 'items') return ok({ items: ITEMS.map((it) => ({ ...it, my_rating: state.ratings[it.run_id] || null })) });
    if (path.startsWith('ratings/')) { state.ratings[path.split('/')[1]] = { ...body, run_id: Number(path.split('/')[1]) }; return ok({ saved: true }); }
    if (path === 'logout') { state.signedIn = false; return ok({}); }
    if (path === 'my-data') return ok({ account: {}, ratings: Object.values(state.ratings) });
    if (path === 'account') { if (body.password !== 'right password!') return no(401, 'That password is not right, so nothing was deleted.'); state.signedIn = false; return ok({ deleted: true, ratings_deleted: 1 }); }
    return no(404, 'Not found.');
  }));
  return state;
}

describe('/review', () => {
  it('says identity is self-declared; a wrong password and a wrong invite explain themselves', async () => {
    fakeServer();
    render(<Review />);
    expect(screen.getByRole('note').textContent).toMatch(/self-declared.*public cannot sign up/s);
    await screen.findByRole('heading', { name: 'Sign in' });
    fireEvent.change(screen.getByLabelText(/Reviewer name/), { target: { value: 'dr.a' } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: 'nope' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Sign in' }).closest('form'));
    expect((await screen.findByRole('alert')).textContent).toMatch(/do not match/);
    fireEvent.click(screen.getByRole('radio', { name: 'Join with an invite code' }));
    fireEvent.change(screen.getByLabelText(/Invite code/), { target: { value: 'x' } });
    fireEvent.change(screen.getByLabelText(/Reviewer name/), { target: { value: 'dr.z' } });
    fireEvent.change(screen.getByLabelText(/^Password \(/), { target: { value: 'abcdefghijkl' } });
    fireEvent.change(screen.getByLabelText(/Password again/), { target: { value: 'different!!!' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Create reviewer account' }).closest('form'));
    expect((await screen.findByRole('alert')).textContent).toMatch(/two passwords are different/);
    fireEvent.change(screen.getByLabelText(/Password again/), { target: { value: 'abcdefghijkl' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Create reviewer account' }).closest('form'));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/invite code is not right/));
  });
  it('signs in, rates an item, moves on, signs out', async () => {
    const s = fakeServer();
    render(<Review />);
    await screen.findByRole('heading', { name: 'Sign in' });
    fireEvent.change(screen.getByLabelText(/Reviewer name/), { target: { value: 'dr.a' } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: 'right password!' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Sign in' }).closest('form'));
    await screen.findByText(/0 of 3 rated/);
    fireEvent.submit(screen.getByRole('button', { name: 'Save rating' }).closest('form'));
    expect(screen.getByRole('alert').textContent).toMatch(/Choose a verdict/);
    fireEvent.click(screen.getByLabelText('Incorrect'));
    fireEvent.click(screen.getByLabelText('2'));
    fireEvent.submit(screen.getByRole('button', { name: 'Save rating' }).closest('form'));
    await screen.findByText(/1 of 3 rated/);
    expect(s.calls.find(([m]) => m === 'PUT')[2]).toMatchObject({ diagnosis_verdict: 'incorrect', quality_rating: 2 });
    expect(screen.getByRole('heading', { name: /Item 2/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Item 1, rated' }));
    expect(screen.getByLabelText('Incorrect').checked).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await screen.findByRole('heading', { name: 'Sign in' });
  });
  it('a network failure says the page needs the internet', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline'); }));
    await expect(api('me')).rejects.toThrow(/need the internet/);
    render(<Review />);
    expect((await screen.findByRole('alert')).textContent).toMatch(/need the internet/);
  });
});

describe('Your data: reviewer account', () => {
  it('deletes only with the right password', async () => {
    const s = fakeServer();
    s.signedIn = true;
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<ReviewerData />);
    await screen.findByText(/Signed in as/);
    fireEvent.change(screen.getByLabelText(/Password, to confirm/), { target: { value: 'nope' } });
    fireEvent.submit(screen.getByRole('button', { name: /Delete my reviewer account/ }).closest('form'));
    expect((await screen.findByRole('alert')).textContent).toMatch(/nothing was deleted/);
    fireEvent.change(screen.getByLabelText(/Password, to confirm/), { target: { value: 'right password!' } });
    fireEvent.submit(screen.getByRole('button', { name: /Delete my reviewer account/ }).closest('form'));
    expect((await screen.findByRole('status', { name: '' }).catch(() => screen.findByText(/Deleted your account and 1 rating/)))).toBeTruthy();
    await screen.findByText(/not signed in as a reviewer/);
  });
});

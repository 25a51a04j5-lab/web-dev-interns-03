import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';
import { api } from './api/client';

vi.mock('./api/client', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
  },
  getToken: () => localStorage.getItem('qveto_token'),
  setToken: (token) => localStorage.setItem('qveto_token', token),
  clearToken: () => localStorage.removeItem('qveto_token'),
}));

const hrUser = {
  id: 2,
  name: 'Morgan HR',
  email: 'morgan@example.test',
  role: 'HR',
};

const candidateUser = {
  id: 3,
  name: 'Casey Candidate',
  email: 'casey@example.test',
  role: 'CANDIDATE',
};

describe('authenticated workspace', () => {
  afterEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
  });

  it('shows sign-in without requesting a session when no token exists', async () => {
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Sign in to Qveto' })).toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
  });

  it('signs in and shows role-aware workspace navigation', async () => {
    api.post.mockResolvedValue({ token: 'hr-token', user: hrUser });
    render(<App />);
    await screen.findByRole('heading', { name: 'Sign in to Qveto' });
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: hrUser.email } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: 'ValidPass123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('heading', { name: 'Hello, Morgan' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Analytics/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Applications/ })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Preview workspace as' })).not.toBeInTheDocument();
    expect(localStorage.getItem('qveto_token')).toBe('hr-token');
  });

  it('restores a saved session and limits candidate navigation', async () => {
    localStorage.setItem('qveto_token', 'candidate-token');
    api.get.mockResolvedValue({ user: candidateUser });
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Hello, Casey' })).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/auth/me');
    expect(screen.getByRole('button', { name: /Candidate Portal/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Public Jobs/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Notifications/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Activity History/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Analytics/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Jobs/ })).not.toBeInTheDocument();
  });

  it('registers new users as candidate sessions and signs them in', async () => {
    api.post.mockResolvedValue({ token: 'new-token', user: candidateUser });
    api.get.mockResolvedValue({ applications: [] });
    render(<App />);
    await screen.findByRole('heading', { name: 'Sign in to Qveto' });
    fireEvent.click(screen.getByRole('tab', { name: 'Create account' }));
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: candidateUser.name } });
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: candidateUser.email } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: 'ValidPass123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create candidate account' }));

    expect(await screen.findByRole('heading', { name: 'My Dashboard' })).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith('/auth/register', {
      name: candidateUser.name,
      email: candidateUser.email,
      password: 'ValidPass123',
    });
    expect(localStorage.getItem('qveto_token')).toBe('new-token');
  });

  it('reports sign-in errors and supports sign-out', async () => {
    api.post.mockRejectedValueOnce(new Error('Invalid email or password'));
    render(<App />);
    await screen.findByRole('heading', { name: 'Sign in to Qveto' });
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: hrUser.email } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'WrongPass123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');

    api.post.mockResolvedValueOnce({ token: 'hr-token', user: hrUser });
    fireEvent.click(screen.getByRole('tab', { name: 'Sign in' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('heading', { name: 'Hello, Morgan' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(localStorage.getItem('qveto_token')).toBeNull());
    expect(await screen.findByRole('heading', { name: 'Sign in to Qveto' })).toBeInTheDocument();
  });
});

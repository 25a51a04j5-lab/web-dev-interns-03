import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdminWorkspace from './AdminWorkspace';

const { api } = vi.hoisted(() => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
}));

vi.mock('../api/client', () => ({ api }));

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

function setupWorkspace() {
  api.get.mockImplementation((endpoint) => {
    if (endpoint === '/company/me') {
      return Promise.resolve({
        company: { id: 1, name: 'Northstar Labs', website: 'https://northstar.example.test', description: 'Recruitment team' },
      });
    }
    return Promise.resolve({
      users: [{ id: 2, name: 'Morgan HR', email: 'morgan@example.test', role: 'HR', isActive: true }],
    });
  });
}

describe('Admin workspace', () => {
  it('updates the company profile', async () => {
    setupWorkspace();
    api.patch.mockResolvedValue({
      company: { id: 1, name: 'Northstar', website: 'https://northstar.example.test', description: 'Updated' },
    });
    render(<AdminWorkspace />);

    fireEvent.change(await screen.findByLabelText('Company name'), {
      target: { value: 'Northstar' },
    });
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Updated' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save company profile' }));

    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/company/me', {
      name: 'Northstar',
      website: 'https://northstar.example.test',
      description: 'Updated',
    }));
    expect(await screen.findByText('Company profile updated.')).toBeInTheDocument();
  });

  it('creates staff accounts using the admin-only staff endpoint', async () => {
    setupWorkspace();
    api.post.mockResolvedValue({ user: { id: 3 } });
    render(<AdminWorkspace />);

    fireEvent.change(await screen.findByLabelText('Full name'), { target: { value: 'Jordan Recruiter' } });
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'jordan@example.test' } });
    fireEvent.change(screen.getByLabelText('Temporary password'), { target: { value: 'StrongPass123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create staff account' }));

    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/auth/users', {
      name: 'Jordan Recruiter',
      email: 'jordan@example.test',
      password: 'StrongPass123',
      role: 'HR',
    }));
    expect(await screen.findByText('Staff account created.')).toBeInTheDocument();
  });

  it('deactivates an individual staff account and reports server failures', async () => {
    setupWorkspace();
    api.patch.mockResolvedValueOnce({
      user: { id: 2, name: 'Morgan HR', email: 'morgan@example.test', role: 'HR', isActive: false },
    });
    render(<AdminWorkspace />);

    fireEvent.click(await screen.findByRole('button', { name: 'Deactivate' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/auth/users/2/status', { isActive: false }));
    expect(await screen.findByText('Staff account deactivated.')).toBeInTheDocument();
    expect(screen.getByText('HR · Inactive')).toBeInTheDocument();
  });
});

import { render, screen, waitFor, act } from '@testing-library/react';
import { AuthProvider, useAuth } from './AuthContext';
import * as api from './api';

jest.mock('./api');

function TestComponent() {
  const { user, loading } = useAuth();
  if (loading) return <div>Loading...</div>;
  return <div>{user ? `Logged in as ${user.username}` : 'Not logged in'}</div>;
}

describe('AuthContext', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('shows loading state initially', () => {
    api.getCurrentUser.mockImplementation(() => new Promise(() => {}));

    render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>
    );

    expect(screen.getByText('Loading...')).toBeInTheDocument();
  });

  test('sets user when authenticated', async () => {
    api.getCurrentUser.mockResolvedValue({
      data: { id: 1, username: 'testuser', email: 'test@example.com' }
    });

    render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Logged in as testuser')).toBeInTheDocument();
    });
  });

  test('sets user to null when not authenticated', async () => {
    api.getCurrentUser.mockRejectedValue(new Error('Unauthorized'));

    render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Not logged in')).toBeInTheDocument();
    });
  });

  test('login updates user state', async () => {
    api.getCurrentUser.mockRejectedValue(new Error('Unauthorized'));
    api.login.mockResolvedValue({
      data: { id: 1, username: 'newuser', email: 'new@example.com' }
    });

    function LoginTestComponent() {
      const { user, loading, login } = useAuth();
      if (loading) return <div>Loading...</div>;
      return (
        <div>
          <span>{user ? user.username : 'No user'}</span>
          <button onClick={() => login('newuser', 'pass')}>Login</button>
        </div>
      );
    }

    render(
      <AuthProvider>
        <LoginTestComponent />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('No user')).toBeInTheDocument();
    });

    await act(async () => {
      screen.getByText('Login').click();
    });

    await waitFor(() => {
      expect(screen.getByText('newuser')).toBeInTheDocument();
    });
  });

  test('logout clears user state', async () => {
    api.getCurrentUser.mockResolvedValue({
      data: { id: 1, username: 'testuser', email: 'test@example.com' }
    });
    api.logout.mockResolvedValue({});

    function LogoutTestComponent() {
      const { user, loading, logout } = useAuth();
      if (loading) return <div>Loading...</div>;
      return (
        <div>
          <span>{user ? user.username : 'No user'}</span>
          <button onClick={logout}>Logout</button>
        </div>
      );
    }

    render(
      <AuthProvider>
        <LogoutTestComponent />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('testuser')).toBeInTheDocument();
    });

    await act(async () => {
      screen.getByText('Logout').click();
    });

    await waitFor(() => {
      expect(screen.getByText('No user')).toBeInTheDocument();
    });
  });
});

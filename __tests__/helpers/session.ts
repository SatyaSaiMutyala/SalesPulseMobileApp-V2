import type {AuthState} from '../../src/features/auth/authSlice';
import type {AuthUser} from '../../src/features/auth/types';

/** A signed-in management user, for tests that only need "someone is signed in". */
export const USER: AuthUser = {
  id: 1,
  name: 'Venkata Suman Cherukuri',
  short: 'Venkata Suman',
  initials: 'VS',
  email: 'cmd@example.test',
  employee_code: 'TLE0001',
  designation: 'Chairman and Managing Director',
  designation_short: 'CMD',
  role: 'mgmt',
  is_management: true,
  employee_id: 1,
  phone: null,
};

export const SIGNED_IN: {auth: AuthState} = {
  auth: {status: 'signedIn', token: '1|test-token', expiresAt: null, user: USER},
};

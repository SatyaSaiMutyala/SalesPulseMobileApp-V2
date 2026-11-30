/** The signed-in person, as the server sends it (Mobile\AuthController::profile). */
export type AuthUser = {
  id: number;
  name: string;
  /** First two words of the name. */
  short: string;
  initials: string;
  email: string;
  employee_code: string | null;
  designation: string | null;
  designation_short: string | null;
  role: 'mgmt' | 'sales';
  is_management: boolean;
  employee_id: number | null;
  phone: string | null;
};

export type LoginRequest = {
  email: string;
  password: string;
  device_name?: string;
};

export type LoginResult = {
  token: string;
  token_type: 'Bearer';
  expires_at: string | null;
  user: AuthUser;
};

export type ChangePasswordRequest = {
  current_password: string;
  password: string;
  password_confirmation: string;
};

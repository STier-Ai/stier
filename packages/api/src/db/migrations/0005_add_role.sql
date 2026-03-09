-- Add role column to users for admin access control
ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user';

-- Set admin role for the primary admin email
UPDATE users SET role = 'admin' WHERE email = 'mail.stier.ai@gmail.com';

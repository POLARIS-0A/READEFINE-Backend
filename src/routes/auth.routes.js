import { Router } from 'express';
import { createClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';
import { supabase as admin } from '../config/supabase.js';
import { requireUser } from '../middlewares/require-user.middleware.js';

const router = Router();

const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

router.post('/signup', async (req, res) => {
  const { fullName, email, password } = req.body ?? {};

  if (typeof fullName !== 'string' || !fullName.trim() ||
      typeof email !== 'string' || !email.trim() ||
      typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'Invalid input' });
  }

  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: { data: { full_name: fullName.trim() } },
  });

  if (error) return res.status(400).json({ error: error.message });
  res.status(201).json({
    user: data.user,
    accessToken: data.session?.access_token ?? null,
    refreshToken: data.session?.refresh_token ?? null,
    requiresEmailConfirmation: !data.session,
  });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body ?? {};

  if (typeof email !== 'string' || !email.trim() ||
      typeof password !== 'string' || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) return res.status(401).json({ error: error.message });

  res.json({
    user: data.user,
    accessToken: data.session.access_token,
    refreshToken: data.session.refresh_token,
  });
});

router.get('/session', requireUser, (req, res) => {
  res.json({ user: req.user });
});

router.post('/refresh', async (req, res) => {
  const { refreshToken } = req.body ?? {};
  if (typeof refreshToken !== 'string' || !refreshToken.trim()) {
    return res.status(400).json({ error: 'Refresh token is required' });
  }

  const { data, error } = await supabase.auth.refreshSession({
    refresh_token: refreshToken,
  });
  if (error || !data.session || !data.user) {
    return res.status(401).json({ error: 'Session is invalid or expired. Please log in again.' });
  }

  res.json({
    user: data.user,
    accessToken: data.session.access_token,
    refreshToken: data.session.refresh_token,
  });
});

router.post('/logout', requireUser, async (req, res) => {
  const token = req.headers.authorization.slice('Bearer '.length);
  const { error } = await admin.auth.admin.signOut(token, 'local');
  if (error) {
    console.error('Could not end user session:', error.message);
    return res.status(502).json({ error: 'Could not end your session. Please try again.' });
  }

  res.json({ ok: true });
});

export default router;

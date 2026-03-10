import type {Env} from '../index'
import {Resend} from 'resend'

function getResend(env: Env): Resend {
	return new Resend(env.RESEND_API_KEY)
}

function getFromAddress(env: Env): string {
	// Use verified custom domain when available; falls back to Resend's shared
	// test sender. Swap RESEND_FROM_EMAIL to e.g. "noreply@yourdomain.com"
	// once a custom domain is verified in Resend.
	return env.RESEND_FROM_EMAIL ?? 'onboarding@resend.dev'
}

export async function sendVerificationEmail(
	env: Env,
	to: string,
	token: string,
): Promise<void> {
	const resend = getResend(env)
	const from = getFromAddress(env)
	const verifyUrl = `${env.WEB_URL}/verify-email?token=${token}`

	const {error} = await resend.emails.send({
		from,
		to: [to],
		subject: 'Verify your stier-ai email address',
		html: `
			<p>Hi,</p>
			<p>Thanks for registering. Click the link below to verify your email address:</p>
			<p><a href="${verifyUrl}">${verifyUrl}</a></p>
			<p>This link will expire in 24 hours. If you did not create an account, you can safely ignore this email.</p>
		`,
		text: `Verify your email: ${verifyUrl}\n\nThis link expires in 24 hours.`,
	})

	if (error) {
		console.error('[email] sendVerificationEmail failed', {to, error})
	}
}

export async function sendPasswordResetEmail(
	env: Env,
	to: string,
	token: string,
): Promise<void> {
	const resend = getResend(env)
	const from = getFromAddress(env)
	const resetUrl = `${env.WEB_URL}/reset-password?token=${token}`

	const {error} = await resend.emails.send({
		from,
		to: [to],
		subject: 'Reset your stier-ai password',
		html: `
			<p>Hi,</p>
			<p>You requested a password reset. Click the link below:</p>
			<p><a href="${resetUrl}">${resetUrl}</a></p>
			<p>This link expires in 1 hour. If you did not request a password reset, you can safely ignore this email.</p>
		`,
		text: `Reset your password: ${resetUrl}\n\nThis link expires in 1 hour.`,
	})

	if (error) {
		console.error('[email] sendPasswordResetEmail failed', {to, error})
	}
}

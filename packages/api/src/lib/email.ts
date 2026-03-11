import type {Env} from '../index'
import {Resend} from 'resend'

interface ResendSendParams {
	to: string
	subject: string
	html: string
	text: string
}

async function sendEmail(env: Env, params: ResendSendParams): Promise<void> {
	const apiKey = env.RESEND_API_KEY
	if (!apiKey) {
		console.error('[email] RESEND_API_KEY is not configured')
		return
	}

	const resend = new Resend(apiKey)
	const from = 'S-Tier AI <onboarding@resend.dev>'

	const {error} = await resend.emails.send({
		from,
		to: [params.to],
		subject: params.subject,
		html: params.html,
		text: params.text,
	})

	if (error) {
		console.error('[email] Resend send failed', {to: params.to, error})
	}
}

export async function sendVerificationEmail(
	env: Env,
	to: string,
	token: string,
): Promise<void> {
	const verifyUrl = `${env.WEB_URL}/verify-email?token=${token}`
	await sendEmail(env, {
		to,
		subject: 'Verify your S-Tier AI email address',
		html: `
			<p>Hi,</p>
			<p>Thanks for registering. Click the link below to verify your email address:</p>
			<p><a href="${verifyUrl}">${verifyUrl}</a></p>
			<p>This link will expire in 24 hours. If you did not create an account, you can safely ignore this email.</p>
		`,
		text: `Verify your email: ${verifyUrl}\n\nThis link expires in 24 hours.`,
	})
}

export async function sendPasswordResetEmail(
	env: Env,
	to: string,
	token: string,
): Promise<void> {
	const resetUrl = `${env.WEB_URL}/reset-password?token=${token}`
	await sendEmail(env, {
		to,
		subject: 'Reset your S-Tier AI password',
		html: `
			<p>Hi,</p>
			<p>You requested a password reset. Click the link below:</p>
			<p><a href="${resetUrl}">${resetUrl}</a></p>
			<p>This link expires in 1 hour. If you did not request a password reset, you can safely ignore this email.</p>
		`,
		text: `Reset your password: ${resetUrl}\n\nThis link expires in 1 hour.`,
	})
}

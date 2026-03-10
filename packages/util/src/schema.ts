import z from 'zod'

// ── Users ──────────────────────────────────────────────────────────────────

export const UserSchema = z.object({
	id: z.string(),
	email: z.string().email(),
	name: z.string().min(1).max(100),
	emailVerified: z.boolean().default(false),
	createdAt: z.string().datetime(),
	updatedAt: z.string().datetime(),
})

export type User = z.infer<typeof UserSchema>

export const RegisterSchema = z.object({
	email: z.string().email(),
	password: z.string().min(8).max(128),
	name: z.string().min(1).max(100),
	turnstileToken: z.string().min(1),
})

export type RegisterInput = z.infer<typeof RegisterSchema>

export const LoginSchema = z.object({
	email: z.string().email(),
	password: z.string().min(1),
})

export type LoginInput = z.infer<typeof LoginSchema>

// ── API Keys ───────────────────────────────────────────────────────────────

export const ApiKeySchema = z.object({
	id: z.string(),
	userId: z.string(),
	name: z.string().min(1).max(100),
	keyHash: z.string(),
	keyPrefix: z.string(), // first 12 chars for display
	createdAt: z.string().datetime(),
	lastUsedAt: z.string().datetime().nullable(),
})

export type ApiKey = z.infer<typeof ApiKeySchema>

export const CreateApiKeySchema = z.object({
	name: z.string().min(1).max(100),
})

export type CreateApiKeyInput = z.infer<typeof CreateApiKeySchema>

// ── Provider Keys ──────────────────────────────────────────────────────────

export const SupportedProviderSchema = z.enum([
	'openai',
	'gemini',
	'anthropic',
	'openrouter',
	'workers-ai',
	'groq',
	'mistral',
	'cohere',
	'perplexity',
	'together',
	'xai',
	'deepseek',
	'fireworks',
	'azure-openai',
	'kivest',
	'opencode',
])

export type SupportedProvider = z.infer<typeof SupportedProviderSchema>

export const ProviderKeySchema = z.object({
	id: z.string(),
	userId: z.string(),
	provider: SupportedProviderSchema,
	label: z.string().max(100).optional(),
	encryptedKey: z.string(),
	createdAt: z.string().datetime(),
})

export type ProviderKey = z.infer<typeof ProviderKeySchema>

export const UpsertProviderKeySchema = z.object({
	provider: SupportedProviderSchema,
	apiKey: z.string().min(1),
	label: z.string().max(100).optional(),
})

export type UpsertProviderKeyInput = z.infer<typeof UpsertProviderKeySchema>

// ── Chat Completions (OpenAI-compatible) ──────────────────────────────────

export const MessageSchema = z.object({
	role: z.enum(['system', 'user', 'assistant', 'tool']),
	content: z.union([
		z.string(),
		z.array(
			z.object({
				type: z.enum(['text', 'image_url']),
				text: z.string().optional(),
				image_url: z.object({url: z.string()}).optional(),
			}),
		),
	]),
	name: z.string().optional(),
})

export type Message = z.infer<typeof MessageSchema>

export const ChatCompletionRequestSchema = z.object({
	model: z.string().min(1),
	messages: z.array(MessageSchema),
	stream: z.boolean().optional().default(false),
	temperature: z.number().min(0).max(2).optional(),
	max_tokens: z.number().int().positive().optional(),
	top_p: z.number().min(0).max(1).optional(),
	frequency_penalty: z.number().min(-2).max(2).optional(),
	presence_penalty: z.number().min(-2).max(2).optional(),
	stop: z.union([z.string(), z.array(z.string())]).optional(),
	n: z.number().int().positive().optional().default(1),
	user: z.string().optional(),
})

export type ChatCompletionRequest = z.infer<typeof ChatCompletionRequestSchema>

// ── Usage ──────────────────────────────────────────────────────────────────

export const UsageLogSchema = z.object({
	id: z.string(),
	userId: z.string(),
	apiKeyId: z.string(),
	provider: SupportedProviderSchema,
	model: z.string(),
	promptTokens: z.number().int().nonnegative(),
	completionTokens: z.number().int().nonnegative(),
	totalTokens: z.number().int().nonnegative(),
	latencyMs: z.number().int().nonnegative(),
	statusCode: z.number().int(),
	createdAt: z.string().datetime(),
})

export type UsageLog = z.infer<typeof UsageLogSchema>

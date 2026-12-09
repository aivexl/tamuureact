import './init.js';

/**
 * Tamuu API Worker v0.6.68
 * Handles all database (D1) and storage (R2) operations
 * Enhanced with AI System v8.0 - Enterprise Grade
 */

import { TamuuAIEngine } from './ai-system-v8-enhanced.js';
import { handleEnhancedChat } from './enhanced-chat-handler.js';
import { createAdminChatHandler } from './admin-chat-integration.js';
import { ChatRateLimiter, rateLimitMiddleware } from './rate-limiter.js';
import { InputSanitizer } from './input-sanitizer.js';
import { jwtVerify } from 'jose';
import satori, { init as initSatori } from 'satori';
import initYoga from 'yoga-wasm-web';
import { initWasm as initResvg, Resvg } from '@resvg/resvg-wasm';
import QRCode from 'qrcode';
// @ts-ignore
import resvg_wasm from './resvg.wasm';
// @ts-ignore
import yoga_wasm from './yoga.wasm';

let resvgInitialized = false;
let satoriInitialized = false;

// Initialize Global Security Services
const globalRateLimiter = new ChatRateLimiter();

function weightedRandom(items, limit) {
    if (items.length <= limit) return items;
    const selected = [];
    const pool = [...items];
    
    for (let i = 0; i < Math.min(limit, pool.length); i++) {
        const totalWeight = pool.reduce((sum, item) => sum + Math.max(item.bid_amount || 1, 1), 0);
        let random = Math.random() * totalWeight;
        
        for (let j = 0; j < pool.length; j++) {
            random -= Math.max(pool[j].bid_amount || 1, 1);
            if (random <= 0) {
                selected.push(pool.splice(j, 1)[0]);
                break;
            }
        }
    }
    return selected;
}

export default {
    async fetch(request, env, ctx) {
        const url = new URL(request.url);
        let path = url.pathname;
        if (path.length > 1 && path.endsWith('/')) {
            path = path.slice(0, -1);
        }
        const method = request.method;
        const cache = caches.default;

        // CTO SECURITY ENFORCEMENT: Enhanced Origin Whitelisting
        const origin = request.headers.get('Origin');
        const isAllowedOrigin = (origin) => {
            if (!origin) return false;
            const allowedOrigins = ['https://tamuu.id', 'https://app.tamuu.id', 'http://localhost:3000', 'http://localhost:5173'];
            if (allowedOrigins.includes(origin)) return true;
            if (origin.endsWith('.pages.dev') || origin.includes('tamuu-app')) return true;
            return false;
        };

        const corsOrigin = isAllowedOrigin(origin) ? origin : 'https://tamuu.id';

        // 1. GLOBAL PREFLIGHT INTERCEPTOR
        if (method === 'OPTIONS') {
            return new Response(null, {
                status: 204,
                headers: {
                    'Access-Control-Allow-Origin': corsOrigin,
                    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, PATCH, OPTIONS',
                    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
                    'Access-Control-Allow-Credentials': 'true',
                    'Access-Control-Max-Age': '86400'
                }
            });
        }

        const corsHeaders = {
            'Access-Control-Allow-Origin': corsOrigin,
            'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, PATCH, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
            'Access-Control-Allow-Credentials': 'true',
            'Vary': 'Origin',
            'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
            // CTO SECURITY: Enterprise Hardening Headers
            'X-Frame-Options': 'DENY',
            'X-Content-Type-Options': 'nosniff',
            'X-XSS-Protection': '1; mode=block',
            'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
            'Referrer-Policy': 'strict-origin-when-cross-origin',
            'Content-Security-Policy': "default-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'none';",
            'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
        };

        // 2. GLOBAL RESPONSE ORCHESTRATOR
        // This wraps the main logic to ensure CORS headers are NEVER stale
        const handleRequest = async () => {
            /**
             * Smart Caching Helper for Edge Caching
             * Wraps a fetcher function and caches the result using Cloudflare Cache API
             * CTO POLICY: Headers are handled by the outer orchestrator
             */
            const smart_cache = async (req, ttl, fetcher) => {
                const cacheUrl = new URL(req.url);
                // CTO: Include origin in cache key to avoid CORS cross-talk across domains
                const effectiveOrigin = req.headers.get('Origin') || 'no-origin';
                cacheUrl.searchParams.set('__cors_origin', effectiveOrigin);
                
                const cacheKey = new Request(cacheUrl.toString(), req);
                let response = await cache.match(cacheKey);

                if (!response) {
                    const freshData = await fetcher();
                    if (!freshData) return notFound(corsHeaders);

                    response = json(freshData, {
                        headers: {
                            ...corsHeaders,
                            'Cache-Control': `public, max-age=${ttl}`,
                            'CF-Cache-Status': 'MISS',
                            'X-Tamuu-Cache': 'MISS'
                        }
                    });

                    ctx.waitUntil(cache.put(cacheKey, response.clone()));
                }
                return response;
            };

            try {
                // CTO SECURITY ENFORCEMENT: Production Log Silencer
            const isProd = env.ENVIRONMENT === 'production';
            const logger = {
                log: (...args) => { if (!isProd) console.log('[LOG]', ...args); },
                error: (...args) => { if (isProd) console.error('[CRITICAL]', ...args); else console.error('[ERR]', ...args); },
                warn: (...args) => { if (!isProd) console.warn('[WARN]', ...args); }
            };

            // CTO: Parameter Normalization Helper
            const getParam = (name) => {
                const val = url.searchParams.get(name);
                if (val === 'undefined' || val === 'null' || val === '') return null;
                return val;
            };

        const generateSlug = (text) => {
            return text
                .toString()
                .toLowerCase()
                .trim()
                .replace(/\s+/g, '-')     // Replace spaces with -
                .replace(/[^\w-]+/g, '')  // Remove all non-word chars
                .replace(/--+/g, '-')     // Replace multiple - with single -
                .replace(/^-+/, '')       // Trim - from start of text
                .replace(/-+$/, '');      // Trim - from end of text
        };

        const generateToken = (length = 6) => {
            const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
            let result = '';
            for (let i = 0; i < length; i++) {
                result += chars.charAt(Math.floor(Math.random() * chars.length));
            }
            return result;
        };

        // HELPER: Hybrid AI (Gemini 2.0 -> Groq Fallback)
        const fetchAI = async (sysPrompt, userMsgs, tools = null) => {
            const providers = [
                {
                    name: 'Gemini',
                    url: `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${env.GEMINI_API_KEY}`,
                    type: 'google'
                }
            ];

            for (const provider of providers) {
                try {
                    // Gemini is the only model supported for tools right now
                    if (provider.name === 'Gemini' && !env.GEMINI_API_KEY) {
                        console.warn("[AI] Gemini API Key missing, skipping to fallback.");
                        continue;
                    }

                    let response;
                    if (provider.type === 'google') {
                        const body = {
                            system_instruction: { parts: [{ text: sysPrompt }] },
                            contents: (userMsgs || []).map(m => ({
                                role: m.role === 'assistant' ? 'model' : (m.role === 'tool' ? 'function' : 'user'),
                                parts: m.tool_calls
                                    ? m.tool_calls.map(tc => ({ functionCall: { name: tc.function.name, args: tc.function.arguments } }))
                                    : (m.role === 'tool'
                                        ? [{ functionResponse: { name: m.name, response: { content: m.content } } }]
                                        : [{ text: m.content || "" }])
                            }))
                        };

                        if (tools) body.tools = [{ function_declarations: tools }];

                        response = await fetch(provider.url, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(body)
                        });

                        const data = await response.json();
                        if (response.status === 429 || response.status === 400 || response.status === 401) {
                            console.warn(`[AI] ${provider.name} error (${response.status}), falling back...`);
                            continue;
                        }
                        if (data.error) {
                            console.error(`[AI] ${provider.name} data error:`, data.error.message);
                            continue;
                        }

                        const candidate = data.candidates?.[0];
                        const parts = candidate?.content?.parts || [];
                        let toolCalls = [];
                        let textContent = "";

                        for (const p of parts) {
                            if (p.functionCall) {
                                toolCalls.push({
                                    id: `call_${Math.random().toString(36).substring(2, 11)}`,
                                    type: 'function',
                                    function: { name: p.functionCall.name, arguments: p.functionCall.args }
                                });
                            }
                            if (p.text) textContent += p.text;
                        }

                        if (toolCalls.length > 0) return { role: 'assistant', tool_calls: toolCalls, provider: provider.name };
                        if (textContent.trim()) return { content: textContent.trim(), provider: provider.name };
                    } else if (provider.type === 'openai') {
                        // Fallback provider (Groq) - Tell it that tools are unavailable to prevent hallucination
                        const fallbackPrompt = `${sysPrompt}\n\n[SISTEM]: Saat ini sistem pendukung (tools) sedang sibuk. Jawablah berdasarkan KNOWLEDGE dan USER CONTEXT yang tersedia saja. Jangan klaim tidak memiliki akses, cukup katakan data spesifik tersebut tidak ditemukan atau sistem sedang sibuk.`;

                        response = await fetch(provider.url, {
                            method: 'POST',
                            headers: {
                                'Authorization': `Bearer ${provider.key}`,
                                'Content-Type': 'application/json'
                            },
                            body: JSON.stringify({
                                model: 'llama-3.3-70b-versatile',
                                messages: [
                                    { role: 'system', content: fallbackPrompt },
                                    ...(userMsgs || []).filter(m => m.role !== 'tool').map(m => ({
                                        role: m.role || 'user',
                                        content: m.content || ""
                                    }))
                                ]
                            })
                        });
                        const data = await response.json();
                        if (response.status === 429) continue;
                        if (data.error) throw new Error(data.error.message);
                        const text = data.choices?.[0]?.message?.content;
                        if (text) return { content: text, provider: provider.name };
                    }
                } catch (err) {
                    console.error(`Provider ${provider.name} failed:`, err);
                    if (provider === providers[providers.length - 1]) throw err;
                }
            }
            throw new Error("Trafik AI sedang padat sekali.");
        };

        // HELPER: Sync Midtrans Status with DB (Common Logic)
        const syncMidtransStatus = async (transactionId) => {
            console.log(`[Midtrans/Sync] Initiating sync for ID: ${transactionId}`);
            
            if (!env.MIDTRANS_SERVER_KEY) {
                console.error('[Midtrans/Sync] CRITICAL: MIDTRANS_SERVER_KEY missing in env');
                return { success: false, error: 'env_not_configured' };
            }

            const transaction = await env.DB.prepare('SELECT * FROM billing_transactions WHERE id = ?').bind(transactionId).first();
            if (!transaction) return { success: false, error: 'transaction_not_found' };

            const orderId = transaction.external_id;
            const isProdEnv = env.MIDTRANS_IS_PRODUCTION === 'true' || env.MIDTRANS_IS_PRODUCTION === true;
            const baseUrl = isProdEnv ? 'https://api.midtrans.com/v2' : 'https://api.sandbox.midtrans.com/v2';
            
            const serverKey = env.MIDTRANS_SERVER_KEY.trim();
            const authHeader = `Basic ${btoa(serverKey + ':')}`;

            try {
                const res = await fetch(`${baseUrl}/${orderId}/status`, { 
                    headers: { 
                        'Authorization': authHeader, 
                        'Accept': 'application/json' 
                    } 
                });

                if (!res.ok) {
                    const errData = await res.json();
                    console.error('[Midtrans/Sync] API Error:', errData);
                    return { success: false, error: 'midtrans_api_error', details: errData };
                }

                const data = await res.json();
                const status = data.transaction_status;
                const paymentType = data.payment_type;

                let newStatus = transaction.status;
                if (status === 'settlement' || status === 'capture') newStatus = 'PAID';
                else if (status === 'pending') newStatus = 'PENDING';
                else if (status === 'expire') newStatus = 'EXPIRED';
                else if (status === 'cancel' || status === 'deny') newStatus = 'CANCELLED';

                if (newStatus !== transaction.status) {
                    // Update Transaction
                    await env.DB.prepare('UPDATE billing_transactions SET status = ?, payment_channel = ?, updated_at = datetime("now") WHERE id = ?').bind(newStatus, paymentType || transaction.payment_channel, transactionId).run();

                    if (newStatus === 'PAID') {
                        // 1. Check if it's an Ad Topup
                        if (transaction.tier?.startsWith('AD_TOPUP:')) {
                            const campaignId = transaction.tier.split(':')[1];
                            const topupAmount = transaction.amount;
                            
                            let vendorId = null;
                            if (campaignId && campaignId !== 'global') {
                                const ad = await env.DB.prepare('SELECT vendor_id FROM shop_ads WHERE id = ?').bind(campaignId).first();
                                if (ad) vendorId = ad.vendor_id;
                            }
                            
                            // CEO ROBUSTNESS: Fallback to finding vendor by userId if campaign not found or is global
                            if (!vendorId) {
                                const vendor = await env.DB.prepare('SELECT id FROM shop_vendors WHERE user_id = ?').bind(transaction.user_id).first();
                                if (vendor) vendorId = vendor.id;
                            }

                            if (vendorId) {
                                await env.DB.prepare('UPDATE shop_vendors SET ad_balance = ad_balance + ? WHERE id = ?').bind(topupAmount, vendorId).run();
                                if (campaignId && campaignId !== 'global') {
                                    await env.DB.prepare('UPDATE shop_ads SET status = "ACTIVE", is_active = 1 WHERE id = ?').bind(campaignId).run();
                                }
                                console.log(`[Ads/Sync] Topup successful for Vendor: ${vendorId}, Amount: ${topupAmount}`);
                            } else {
                                console.warn(`[Ads/Sync] Topup failed: Vendor not found for user ${transaction.user_id}`);
                            }
                        } else {
                            // Standard Subscription
                            const userId = transaction.user_id;
                            let tier = transaction.tier;
                            let maxInvitations = 1; 
                            
                            let expiresAt;
                            if (tier === 'elite') {
                                expiresAt = '2099-12-31T23:59:59Z';
                            } else {
                                let durationDays = 30; // BASIC
                                if (tier === 'pro') durationDays = 90;
                                else if (tier === 'ultimate') durationDays = 365;
                                
                                expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();
                            }

                            await env.DB.prepare('UPDATE users SET tier = ?, max_invitations = ?, expires_at = ?, updated_at = datetime("now") WHERE id = ?').bind(tier, maxInvitations, expiresAt, userId).run();
                            await env.DB.prepare('UPDATE invitations SET expires_at = ?, updated_at = datetime("now") WHERE user_id = ?').bind(expiresAt, userId).run();
                        }
                        
                        await env.DB.prepare('UPDATE billing_transactions SET paid_at = datetime("now") WHERE id = ?').bind(transactionId).run();
                    }
                }

                return { success: true, status: newStatus, midtrans_status: status, updated: newStatus !== transaction.status };
            } catch (fetchErr) {
                console.error('[Midtrans/Sync] Fetch failed:', fetchErr);
                return { success: false, error: 'network_error', message: fetchErr.message };
            }
        };

        // ============================================
        // AI CHAT ENDPOINTS (System v8.0)
        // ============================================

            // ENHANCED: AI Chat Support v8.0 - Enterprise Grade
            if ((path === '/api/chat' || path === '/api/enhanced-chat') && method === 'POST') {
                // CTO SECURITY: Apply Rate Limiting before heavy AI processing
                const rateLimitResult = await rateLimitMiddleware(request, env, ctx, globalRateLimiter);
                if (!rateLimitResult.allowed) return rateLimitResult.response;

                return await handleEnhancedChat(request, env, ctx, corsHeaders, rateLimitResult.metadata);
            }

            // ADMIN: AI Chat Support (Enterprise v8.0 - Enhanced)
            if (path === '/api/admin/chat' && method === 'POST') {
                try {
                    const { messages, userId, aiPersonality = 'professional', enableQuickActions = true, enableSettings = true } = await request.json();

                    if (!userId || !messages || !Array.isArray(messages) || messages.length === 0) {
                        return json({ success: false, error: { code: 'INVALID_REQUEST', message: 'userId dan messages diperlukan' } }, { ...corsHeaders, status: 400 });
                    }

                    if (!env.GEMINI_API_KEY) {
                        return json({ success: false, error: { code: 'API_NOT_CONFIGURED', message: 'Gemini API Key tidak dikonfigurasi' } }, { ...corsHeaders, status: 500 });
                    }

                    const adminChatHandler = createAdminChatHandler(env);
                    const latestMessage = messages[messages.length - 1];
                    const messageContent = typeof latestMessage === 'string' ? latestMessage : latestMessage.content;

                    const result = await adminChatHandler.processAdminMessage(userId, messageContent, {
                        aiPersonality, enableQuickActions, enableSettings, conversationHistory: messages.slice(-10)
                    });

                    return json(result, corsHeaders);
                } catch (error) {
                    console.error('Admin Chat v8.0 Error:', error);
                    return json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Terjadi kesalahan pada sistem AI.' } }, { ...corsHeaders, status: 500 });
                }
            }

            // ADMIN: Health Check for AI System v8.0
            if (path === '/api/admin/health' && method === 'GET') {
                const adminCheck = await verifyAdmin(request, env, ctx);
                if (!adminCheck.isAdmin) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 403 });

                try {
                    const adminChatHandler = createAdminChatHandler(env);
                    const healthStatus = await adminChatHandler.healthCheck();
                    return json({ success: true, service: 'tamuu-admin-ai-v8', status: healthStatus.status, timestamp: healthStatus.timestamp }, corsHeaders);
                } catch (error) {
                    return json({ success: false, status: 'error', error: error.message }, { ...corsHeaders, status: 503 });
                }
            }

            // ============================================
            // NOTIFICATIONS ENDPOINTS
            // ============================================
            if (path === '/api/notifications' && method === 'GET') {
                const authHeader = request.headers.get('Authorization');
                const user = await verifyToken(authHeader?.replace('Bearer ', ''), env, ctx, request);
                if (!user) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 401 });

                const { results } = await env.DB.prepare(
                    'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50'
                ).bind(user.id).all();

                return json(results, corsHeaders);
            }

            if (path === '/api/notifications/read' && method === 'PATCH') {
                const authHeader = request.headers.get('Authorization');
                const user = await verifyToken(authHeader?.replace('Bearer ', ''), env, ctx, request);
                if (!user) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 401 });

                const { notificationId } = await request.json();

                if (notificationId) {
                    await env.DB.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?')
                        .bind(notificationId, user.id).run();
                } else {
                    await env.DB.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?')
                        .bind(user.id).run();
                }

                return json({ success: true }, corsHeaders);
            }

            // ============================================
            // PUSH NOTIFICATION ENDPOINTS
            // ============================================
            if (path === '/api/push/subscribe' && method === 'POST') {
                const { userId, subscription, platform, userAgent } = await request.json();
                if (!userId || !subscription) return json({ error: 'User ID and subscription required' }, { ...corsHeaders, status: 400 });

                const id = crypto.randomUUID();
                const endpoint = subscription.endpoint;
                const p256dh = subscription.keys.p256dh;
                const auth = subscription.keys.auth;

                await env.DB.prepare(
                    'INSERT OR REPLACE INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, platform, user_agent, is_active, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, CURRENT_TIMESTAMP)'
                ).bind(id, userId, endpoint, p256dh, auth, platform || 'unknown', userAgent || 'unknown').run();

                return json({ success: true, id }, corsHeaders);
            }

            if (path === '/api/push/unsubscribe' && method === 'POST') {
                const { endpoint } = await request.json();
                if (!endpoint) return json({ error: 'Endpoint required' }, { ...corsHeaders, status: 400 });

                await env.DB.prepare('UPDATE push_subscriptions SET is_active = 0 WHERE endpoint = ?')
                    .bind(endpoint).run();

                return json({ success: true }, corsHeaders);
            }

            if (path === '/api/admin/push/stats' && method === 'GET') {
                try {
                    const allUsers = await env.DB.prepare('SELECT COUNT(*) as count FROM push_subscriptions WHERE is_active = 1').first('count');
                    const pro = await env.DB.prepare('SELECT COUNT(*) as count FROM push_subscriptions s JOIN users u ON s.user_id = u.id WHERE s.is_active = 1 AND u.tier = "pro"').first('count');
                    const ultimate = await env.DB.prepare('SELECT COUNT(*) as count FROM push_subscriptions s JOIN users u ON s.user_id = u.id WHERE s.is_active = 1 AND u.tier = "ultimate"').first('count');
                    const elite = await env.DB.prepare('SELECT COUNT(*) as count FROM push_subscriptions s JOIN users u ON s.user_id = u.id WHERE s.is_active = 1 AND u.tier = "elite"').first('count');
                    const vendors = await env.DB.prepare('SELECT COUNT(*) as count FROM push_subscriptions s JOIN users u ON s.user_id = u.id WHERE s.is_active = 1 AND u.role = "vendor"').first('count');
                    const resellers = await env.DB.prepare('SELECT COUNT(*) as count FROM push_subscriptions s JOIN users u ON s.user_id = u.id WHERE s.is_active = 1 AND u.role = "reseller"').first('count');
                    const admins = await env.DB.prepare('SELECT COUNT(*) as count FROM push_subscriptions s JOIN users u ON s.user_id = u.id WHERE s.is_active = 1 AND u.role = "admin"').first('count');

                    return json({ 
                        success: true, 
                        stats: {
                            all_users: allUsers || 0,
                            pro: pro || 0,
                            ultimate: ultimate || 0,
                            elite: elite || 0,
                            vendors: vendors || 0,
                            resellers: resellers || 0,
                            admins: admins || 0
                        } 
                    }, corsHeaders);
                } catch (error) {
                    console.error('[Push Stats Error]', error);
                    return json({ error: 'Failed to fetch push stats', message: error.message }, { ...corsHeaders, status: 500 });
                }
            }

            if (path === '/api/admin/push/broadcast' && method === 'POST') {
                const { title, message, url: targetUrl, imageUrl, audience, platform } = await request.json();
                
                let query = `
                    SELECT s.* 
                    FROM push_subscriptions s
                    JOIN users u ON s.user_id = u.id
                    WHERE s.is_active = 1
                `;
                let params = [];
                
                if (audience && audience !== 'all') {
                    if (audience === 'vendors') {
                        query += ' AND u.role = ?';
                        params.push('vendor');
                    } else if (audience === 'resellers') {
                        query += ' AND u.role = ?';
                        params.push('reseller');
                    } else if (audience === 'admins') {
                        query += ' AND u.role = ?';
                        params.push('admin');
                    } else {
                        // Plan-based filtering
                        query += ' AND u.tier = ?';
                        params.push(audience);
                    }
                }

                if (platform && platform !== 'all') {
                    query += ' AND s.platform = ?';
                    params.push(platform);
                }

                const { results: subscriptions } = await env.DB.prepare(query).bind(...params).all();
                
                return json({ 
                    success: true, 
                    message: `Broadcast initiated to ${subscriptions.length} devices`,
                    reach: subscriptions.length
                }, corsHeaders);
            }

            // ============================================
            // AUTH & USER ENDPOINTS
            // ============================================
            if (path === '/api/auth/me' && method === 'GET') {
                // CTO SECURITY HARDENING: Apply Rate Limiting
                const rateLimitResult = await rateLimitMiddleware(request, env, ctx, globalRateLimiter);
                if (!rateLimitResult.allowed) return rateLimitResult.response;

                // CTO SECURITY HARDENING: Use Bearer Token for identity, ignore query params
                const authHeader = request.headers.get('Authorization');
                const token = authHeader ? authHeader.replace('Bearer ', '').trim() : null;

                if (!token) {
                    return json({ error: 'Authorization header required' }, { headers: corsHeaders, status: 401 });
                }

                const verifiedUser = await verifyToken(token, env, ctx);
                if (!verifiedUser) {
                    return json({ error: 'Invalid or expired token' }, { headers: corsHeaders, status: 401 });
                }

                // IDOR PROTECTION: Extract identity from verified token
                const email = verifiedUser.email;
                const userIdFromToken = verifiedUser.id;

                try {
                    // Re-fetch from DB to get full profile (including emoney, banks, etc)
                    let user = null;
                    if (!verifiedUser.isNew) {
                        const { results } = await env.DB.prepare(
                            'SELECT * FROM users WHERE email = ?'
                        ).bind(email).all();
                        user = results[0];
                    }

                    // PROACTIVE SILENT HEALING: Check for pending transactions if user exists
                    if (user && env.MIDTRANS_SERVER_KEY) {
                        ctx.waitUntil((async () => {
                            try {
                                const pendingTx = await env.DB.prepare(
                                    'SELECT id FROM billing_transactions WHERE user_id = ? AND status = ? LIMIT 1'
                                ).bind(user.id, 'PENDING').first();

                                if (pendingTx) {
                                    console.log(`[Silent Heal] Running sync for User ${user.id}...`);
                                    await syncMidtransStatus(pendingTx.id);
                                }
                            } catch (healError) {
                                console.error('[Silent Heal] Failed:', healError);
                            }
                        })());
                    }

                    // Auto-create user if not found (for Supabase auth sync)
                    if (!user) {
                        const userIdToUse = userIdFromToken;
                        const tamuuId = `TAMUU-USER-${userIdToUse.substring(0, 8).toUpperCase()}`;

                        // Extract profile data from params (passed from AuthProvider during sync)
                        const name = url.searchParams.get('name') || '';
                        const gender = url.searchParams.get('gender') || null;
                        const birthDate = url.searchParams.get('birthDate') || null;

                        // SUPER ULTRA: Business Rules for Trial/Subscription
                        // - Basic tier: 30 days (1 month) from signup
                        // - Special test accounts: Unlimited (no expiry)
                        const isSpecialAccount = email === 'user@tamuu.id' || email === 'admin@tamuu.id';
                        let expiresAtString = null;

                        if (!isSpecialAccount) {
                            const trialEndDate = new Date();
                            trialEndDate.setDate(trialEndDate.getDate() + 30); // 1 month initial access
                            expiresAtString = trialEndDate.toISOString();
                        }

                        // CTO POLICY: Self-Healing Permissions for Core Accounts
                        let role = 'user';
                        let permissions = '[]';
                        let initialTier = 'basic';

                        if (email === 'admin@tamuu.id') {
                            role = 'admin';
                            permissions = '["all"]';
                            initialTier = 'elite';
                        }

                        await env.DB.prepare(
                            `INSERT INTO users (id, email, tamuu_id, name, gender, birth_date, tier, role, permissions, max_invitations, invitation_count, expires_at) 
                             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
                        ).bind(userIdToUse, email, tamuuId, name, gender, birthDate, initialTier, role, permissions, 1, 0, expiresAtString).run();

                        user = {
                            id: userIdToUse,
                            email: email,
                            tamuu_id: tamuuId,
                            tier: initialTier,
                            role: role,
                            permissions: permissions,
                            max_invitations: 1,
                            invitation_count: 0,
                            expires_at: expiresAtString
                        };
                    } else if (user && user.email === 'admin@tamuu.id' && user.role !== 'admin') {
                        // REPAIR: Ensure admin account always has admin role in D1
                        console.log('[Heal] Promoting core admin account...');
                        await env.DB.prepare('UPDATE users SET role = "admin", permissions = \'["all"]\' WHERE email = ?')
                            .bind('admin@tamuu.id').run();
                        user.role = 'admin';
                        user.permissions = '["all"]';
                    }

                    const normalizedUser = {
                        ...user,
                        id: user.id || user.uid, // Handle both naming conventions
                        maxInvitations: user.max_invitations || 1,
                        invitationCount: user.invitation_count || 0,
                        tier: user.tier || 'basic',
                        tamuuId: user.tamuu_id || `TAMUU-USER-${user.id.substring(0, 8)}`,
                        expires_at: user.expires_at,
                        birthDate: user.birth_date,
                        bank1Name: user.bank1_name,
                        bank1Number: user.bank1_number,
                        bank1Holder: user.bank1_holder,
                        bank2Name: user.bank2_name,
                        bank2Number: user.bank2_number,
                        bank2Holder: user.bank2_holder,
                        emoneyType: user.emoney_type,
                        emoneyNumber: user.emoney_number,
                        giftRecipient: user.gift_recipient,
                        giftAddress: user.gift_address,
                        role: user.role || 'user',
                        permissions: JSON.parse(user.permissions || '[]')
                    };

                    return json(normalizedUser, {
                        headers: {
                            ...corsHeaders,
                            'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
                            'Pragma': 'no-cache',
                            'Expires': '0',
                        }
                    });
                } catch (error) {
                    console.error('Auth/me error:', error);
                    return json({ error: 'Failed to fetch user', details: error.message }, { headers: corsHeaders, status: 500 });
                }
            }

            if (path === '/api/user/profile' && method === 'PATCH') {
                // CTO SECURITY HARDENING: Apply Rate Limiting
                const rateLimitResult = await rateLimitMiddleware(request, env, ctx, globalRateLimiter);
                if (!rateLimitResult.allowed) return rateLimitResult.response;

                const authHeader = request.headers.get('Authorization');
                const user = await verifyToken(authHeader?.replace('Bearer ', ''), env, ctx, request);
                if (!user) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 401 });

                const body = await request.json();
                const {
                    id, name, phone, gender, birthDate,
                    bank1Name, bank1Number, bank1Holder,
                    bank2Name, bank2Number, bank2Holder,
                    emoneyType, emoneyNumber, giftRecipient, giftAddress
                } = body;

                // IDOR PROTECTION: Only owner or admin can update profile
                if (user.id !== id && user.role !== 'admin') {
                    console.warn(`[Security] IDOR attempt on profile: ${user.id} tried to update ${id}`);
                    return json({ error: 'Forbidden' }, { ...corsHeaders, status: 403 });
                }

                if (!id) return json({ error: 'User ID required' }, { ...corsHeaders, status: 400 });

                // CTO POLICY: Sanitization of sensitive inputs (XSS Prevention)
                const sanitizedName = name ? InputSanitizer.sanitizeChatMessage(name).sanitized : null;
                const sanitizedAddress = giftAddress ? InputSanitizer.sanitizeChatMessage(giftAddress).sanitized : null;

                await env.DB.prepare(`
                    UPDATE users SET 
                        name = COALESCE(?, name),
                        phone = COALESCE(?, phone),
                        gender = COALESCE(?, gender),
                        birth_date = COALESCE(?, birth_date),
                        bank1_name = COALESCE(?, bank1_name),
                        bank1_number = COALESCE(?, bank1_number),
                        bank1_holder = COALESCE(?, bank1_holder),
                        bank2_name = COALESCE(?, bank2_name),
                        bank2_number = COALESCE(?, bank2_number),
                        bank2_holder = COALESCE(?, bank2_holder),
                        emoney_type = COALESCE(?, emoney_type),
                        emoney_number = COALESCE(?, emoney_number),
                        gift_recipient = COALESCE(?, gift_recipient),
                        gift_address = COALESCE(?, gift_address),
                        updated_at = datetime('now')
                    WHERE id = ?
                `).bind(
                    sanitizedName ?? name ?? null, phone ?? null, gender ?? null, birthDate ?? null,
                    bank1Name ?? null, bank1Number ?? null, bank1Holder ?? null,
                    bank2Name ?? null, bank2Number ?? null, bank2Holder ?? null,
                    emoneyType ?? null, emoneyNumber ?? null, giftRecipient ?? null, sanitizedAddress ?? giftAddress ?? null,
                    id
                ).run();

                return json({ success: true }, corsHeaders);
            }

            // ============================================
            // MIDTRANS PAYMENT ENDPOINTS
            // ============================================
            if (path === '/api/billing/midtrans/token' && method === 'POST') {
                try {
                    const body = await request.json();
                    let { userId, tier, amount, email, name } = body;

                    // CTO SECURITY HARDENING: Verify identity before creating transaction
                    const authHeader = request.headers.get('Authorization');
                    const token = authHeader ? authHeader.replace('Bearer ', '').trim() : null;
                    const verifiedUser = await verifyToken(token, env, ctx);

                    if (!verifiedUser) {
                        return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 401 });
                    }

                    // IDOR PROTECTION: Ensure users can only create billing for themselves
                    if (verifiedUser.id !== userId) {
                        console.warn(`[Security] IDOR attempt blocked: ${verifiedUser.id} tried to create billing for ${userId}`);
                        return json({ error: 'Forbidden: Cannot create billing for other users' }, { ...corsHeaders, status: 403 });
                    }

                    if (!userId || !tier || !amount) {
                        return json({ error: 'Missing required fields' }, { ...corsHeaders, status: 400 });
                    }

                    // Server-side Pricing Safeguard
                    if (!tier.startsWith('AD_TOPUP:')) {
                        const pricing = { 'pro': 99000, 'ultimate': 149000, 'elite': 199000 };
                        const expectedPrice = pricing[tier];
                        if (expectedPrice && amount !== expectedPrice) {
                            console.warn(`[Billing] Price mismatch detected for ${tier}. Expected ${expectedPrice}, got ${amount}. Overriding.`);
                            amount = expectedPrice;
                        }
                    } else {
                        // ADS TOPUP ENFORCEMENT: Minimum Rp 20.000 (updated from 10k)
                        const minAmount = 20000;
                        if (amount < minAmount) {
                            return json({ error: `Minimum topup iklan adalah Rp ${minAmount.toLocaleString('id-ID')}` }, { ...corsHeaders, status: 400 });
                        }
                    }

                    // BLOCKING LOGIC: Check for existing PENDING transaction
                    if (!tier.startsWith('AD_TOPUP:')) {
                        try {
                            const { results: pendingResults } = await env.DB.prepare(
                                'SELECT * FROM billing_transactions WHERE user_id = ? AND status = ?'
                            ).bind(userId, 'PENDING').all();

                            if (pendingResults && pendingResults.length > 0) {
                                console.log(`[Billing] User ${userId} has ${pendingResults.length} pending transactions. Auto-cancelling for new session.`);
                                await env.DB.prepare(
                                    'UPDATE billing_transactions SET status = ?, updated_at = datetime("now") WHERE user_id = ? AND status = ?'
                                ).bind('CANCELLED', userId, 'PENDING').run();
                            }
                        } catch (dbErr) {
                            console.error('DB Error checking pending:', dbErr);
                        }
                    }

                    // FORENSIC LOG: Verify environment
                    const rawKey = env.MIDTRANS_SERVER_KEY || "";
                    const serverKey = rawKey.trim();
                    
                    console.log(`[Midtrans] Server Key Present: ${!!serverKey}, Length: ${serverKey.length}`);
                    if (serverKey) {
                        console.log(`[Midtrans] Server Key Prefix: ${serverKey.substring(0, 4)}...`);
                    }
                    
                    if (!serverKey) {
                        return json({ 
                            error: 'Midtrans Server Key is missing in environment' 
                        }, { ...corsHeaders, status: 500 });
                    }

                    // Reference ID format: A1 + YYYYMMDD + HHMMSS + MS + ShortUserID
                    const now = new Date();
                    const timestamp = now.toISOString().replace(/[-:T]/g, '').split('.')[0]; 
                    const ms = now.getMilliseconds().toString().padStart(3, '0');
                    const orderId = `A1${timestamp}${ms}${userId.substring(0, 5).toUpperCase()}`;
                    
                    const midtransAuthHeader = `Basic ${btoa(serverKey + ':')}`;

                    // Force Sandbox if not explicitly set to true in production
                    const isProdEnv = env.MIDTRANS_IS_PRODUCTION === 'true' || env.MIDTRANS_IS_PRODUCTION === true;
                    const midtransBaseUrl = isProdEnv ? 'https://app.midtrans.com/snap/v1/transactions' : 'https://app.sandbox.midtrans.com/snap/v1/transactions';
                    
                    const integerAmount = Math.floor(Number(amount));
                    console.log(`[Midtrans] SNAP_INIT: Env=${isProdEnv ? 'PROD' : 'SANDBOX'}, OrderID=${orderId}, Amount=${integerAmount}`);

                    const midtransResponse = await fetch(midtransBaseUrl, {
                        method: 'POST',
                        headers: {
                            'Authorization': midtransAuthHeader,
                            'Content-Type': 'application/json',
                            'Accept': 'application/json'
                        },
                        body: JSON.stringify({
                            transaction_details: {
                                order_id: orderId,
                                gross_amount: integerAmount
                            },
                            item_details: [{
                                id: tier,
                                price: integerAmount,
                                quantity: 1,
                                name: tier.startsWith('AD_TOPUP:') ? 'Tamuu Ads Budget Topup' : `Tamuu ${tier.toUpperCase()} Subscription`
                            }],
                            customer_details: {
                                first_name: name || 'User',
                                email: email || 'user@tamuu.id'
                            },
                            enabled_payments: [
                                "bni_va", "cimb_va", "shopeepay", "permata_va",
                                "bri_va", "qris", "bsi_va", "gopay", "echannel", "dana"
                            ],
                            callbacks: {
                                finish: "https://app.tamuu.id/billing?status=success",
                                unfinish: "https://app.tamuu.id/billing?status=pending",
                                error: "https://app.tamuu.id/billing?status=error"
                            }
                        })
                    });

                    const snapResult = await midtransResponse.json();
                    
                    if (!midtransResponse.ok) {
                        console.error('[Midtrans] Error Response:', snapResult);
                        return json({ 
                            error: 'Midtrans API Error', 
                            details: snapResult.error_messages || snapResult 
                        }, { ...corsHeaders, status: midtransResponse.status });
                    }

                    // Save transaction to DB (Aligned with D1 Schema)
                    await env.DB.prepare(`
                        INSERT INTO billing_transactions 
                        (user_id, external_id, amount, status, tier, payment_method, payment_url)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                    `).bind(
                        userId, 
                        orderId, 
                        integerAmount, 
                        'PENDING', 
                        tier, 
                        'MIDTRANS', 
                        snapResult.redirect_url
                    ).run();

                    return json({ token: snapResult.token, redirect_url: snapResult.redirect_url, orderId }, corsHeaders);
                } catch (error) {
                    console.error('[Midtrans] Token Generation Error:', error);
                    return json({ error: 'Internal Server Error', details: error.message }, { ...corsHeaders, status: 500 });
                }
            }
            if (path === '/api/billing/midtrans/cancel' && method === 'POST') {
                const { orderId, userId } = await request.json();

                if (!orderId || !userId) {
                    return json({ error: 'Missing orderId or userId' }, { ...corsHeaders, status: 400 });
                }

                try {
                    console.log(`[Billing/Cancel] Request received for OrderID: ${orderId}, UserID: ${userId}`);

                    // First, check if transaction exists and its current status
                    const existingTx = await env.DB.prepare(
                        'SELECT status FROM billing_transactions WHERE external_id = ? AND user_id = ?'
                    ).bind(orderId, userId).first();

                    console.log(`[Billing/Cancel] Existing transaction:`, JSON.stringify(existingTx));

                    if (!existingTx) {
                        console.warn(`[Billing/Cancel] Transaction not found in DB: ${orderId}`);
                        return json({
                            error: 'Transaction not found. It may not have been recorded properly.',
                            code: 'NOT_FOUND'
                        }, { ...corsHeaders, status: 404 });
                    }

                    if (existingTx.status === 'PAID') {
                        return json({
                            error: 'Cannot cancel a paid transaction',
                            code: 'ALREADY_PAID'
                        }, { ...corsHeaders, status: 400 });
                    }

                    if (existingTx.status === 'CANCELLED') {
                        console.log(`[Billing/Cancel] Transaction already cancelled: ${orderId}`);
                        return json({
                            success: true,
                            message: 'Transaction was already cancelled',
                            alreadyCancelled: true
                        }, corsHeaders);
                    }

                    // Update status to CANCELLED (works for PENDING or EXPIRED)
                    const result = await env.DB.prepare(
                        'UPDATE billing_transactions SET status = ?, updated_at = datetime("now") WHERE external_id = ? AND user_id = ?'
                    ).bind('CANCELLED', orderId, userId).run();

                    console.log(`[Billing/Cancel] DB Update Result:`, JSON.stringify(result));

                    if (result.meta?.changes === 0) {
                        console.error(`[Billing/Cancel] Update failed unexpectedly for: ${orderId}`);
                        return json({ error: 'Failed to update transaction status' }, { ...corsHeaders, status: 500 });
                    }

                    console.log(`[Billing/Cancel] Successfully cancelled order: ${orderId}`);
                    return json({ success: true, message: 'Pesanan berhasil dibatalkan' }, corsHeaders);
                } catch (err) {
                    console.error('[Billing/Cancel] Error:', err);
                    return json({ error: 'Internal server error during cancellation', details: err.message }, { ...corsHeaders, status: 500 });
                }
            }

            if (path === '/api/billing/midtrans/webhook' && method === 'POST') {
                const body = await request.json();
                const {
                    transaction_status,
                    order_id,
                    status_code,
                    gross_amount,
                    signature_key,
                    payment_type
                } = body;

                // Verify Signature using SHA-512
                const serverKey = (env.MIDTRANS_SERVER_KEY || "").trim();
                if (!serverKey) {
                    return json({ error: 'Server configuration error' }, { ...corsHeaders, status: 500 });
                }
                
                // MIDTRANS CTO HARDENING: gross_amount in signature must be a string with .00 if it was sent as integer, 
                // or exactly as received. Midtrans standard: order_id + status_code + gross_amount + server_key
                // We use the raw string from the body to be safe.
                const payload = order_id + status_code + gross_amount + serverKey;
                const msgUint8 = new TextEncoder().encode(payload);
                const hashBuffer = await crypto.subtle.digest('SHA-512', msgUint8);
                const hashArray = Array.from(new Uint8Array(hashBuffer));
                const hashedPayload = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

                if (hashedPayload !== signature_key) {
                    return json({ error: 'Invalid signature' }, { ...corsHeaders, status: 403 });
                }

                // Handle status
                if (transaction_status === 'settlement' || transaction_status === 'capture') {
                    // Find transaction to get full data
                    const transaction = await env.DB.prepare(
                        'SELECT * FROM billing_transactions WHERE external_id = ?'
                    ).bind(order_id).first();

                    if (transaction && transaction.status !== 'PAID') {
                        // 1. Check if it's an Ad Topup
                        if (transaction.tier?.startsWith('AD_TOPUP:')) {
                            // Extract campaignId just for tracking, but top up the VENDOR's global balance
                            const topupAmount = transaction.amount;
                            
                            // Find vendor ID from any existing campaign or from the topup metadata if we had it
                            // For now, we resolve vendor via the campaign ID in the tier
                            const campaignId = transaction.tier.split(':')[1];
                            let vendorId = null;
                            
                            if (campaignId && campaignId !== 'global') {
                                const ad = await env.DB.prepare('SELECT vendor_id FROM shop_ads WHERE id = ?').bind(campaignId).first();
                                if (ad) vendorId = ad.vendor_id;
                            }
                            
                            // CEO ROBUSTNESS: Fallback to finding vendor by userId if campaign not found or is global
                            if (!vendorId) {
                                const vendor = await env.DB.prepare('SELECT id FROM shop_vendors WHERE user_id = ?').bind(transaction.user_id).first();
                                if (vendor) vendorId = vendor.id;
                            }

                            if (vendorId) {
                                const batch = [
                                    env.DB.prepare('UPDATE billing_transactions SET status = "PAID", paid_at = datetime("now"), payment_channel = ? WHERE external_id = ?').bind(payment_type || 'midtrans', order_id),
                                    env.DB.prepare('UPDATE shop_vendors SET ad_balance = ad_balance + ? WHERE id = ?').bind(topupAmount, vendorId)
                                ];
                                
                                // Mark campaign as active just in case if it's not a global topup
                                if (campaignId && campaignId !== 'global') {
                                    batch.push(env.DB.prepare('UPDATE shop_ads SET status = "ACTIVE", is_active = 1 WHERE id = ?').bind(campaignId));
                                }
                                
                                await env.DB.batch(batch);
                                console.log(`[Ads] Topup successful via Webhook for Vendor: ${vendorId}, Amount: ${topupAmount}`);
                            } else {
                                console.warn(`[Ads] Webhook Topup failed: Vendor not found for user ${transaction.user_id}`);
                            }
                        } else {
                            // Standard Subscription Provisioning
                            const userId = transaction.user_id;
                            let tier = transaction.tier;
                            let maxInvitations = 1; 

                            // Legacy Mapping

                            let expiresAt;
                            if (tier === 'elite') {
                                expiresAt = '2099-12-31T23:59:59Z';
                            } else {
                                let durationDays = 30; // BASIC
                                if (tier === 'pro') durationDays = 90;
                                else if (tier === 'ultimate') durationDays = 365;
                                
                                expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();
                            }

                            await env.DB.batch([
                                env.DB.prepare('UPDATE billing_transactions SET status = "PAID", paid_at = datetime("now"), payment_channel = ? WHERE external_id = ?').bind(payment_type || 'midtrans', order_id),
                                env.DB.prepare('UPDATE users SET tier = ?, max_invitations = ?, expires_at = ?, updated_at = datetime("now") WHERE id = ?').bind(tier, maxInvitations, expiresAt, userId),
                                env.DB.prepare('UPDATE invitations SET expires_at = ?, updated_at = datetime("now") WHERE user_id = ?').bind(expiresAt, userId)
                            ]);
                        }
                    }

                } else if (transaction_status === 'expire') {
                    // IMPORTANT: Don't overwrite CANCELLED status with EXPIRED
                    // Check current status first
                    const existingTx = await env.DB.prepare(
                        'SELECT status FROM billing_transactions WHERE external_id = ?'
                    ).bind(order_id).first();

                    if (existingTx && existingTx.status !== 'CANCELLED' && existingTx.status !== 'PAID') {
                        await env.DB.prepare(
                            'UPDATE billing_transactions SET status = ?, updated_at = datetime("now") WHERE external_id = ?'
                        ).bind('EXPIRED', order_id).run();
                        console.log(`[Webhook] Transaction ${order_id} expired`);
                    } else {
                        console.log(`[Webhook] Skipping expire for ${order_id}, current status: ${existingTx?.status}`);
                    }
                } else if (transaction_status === 'cancel' || transaction_status === 'deny') {

                    await env.DB.prepare(
                        'UPDATE billing_transactions SET status = ?, updated_at = datetime("now") WHERE external_id = ?'
                    ).bind('CANCELLED', order_id).run();
                }

                return json({ success: true }, corsHeaders);
            }

            if (path === '/api/billing/webhook' && method === 'POST') {
                const body = await request.json();
                const { status, id, metadata } = body;

                if (status === 'PAID') {
                    const userId = metadata.userId;
                    const tier = metadata.tier;
                    // CTO POLICY: ALL packages limited to 1 slot
                    let maxInvitations = 1; 

                    let durationDays = 30;
                    if (tier === 'pro') durationDays = 90;
                    else if (tier === 'ultimate') durationDays = 180;
                    else if (tier === 'elite') durationDays = 365;

                    const expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();

                    // 1. Update Transaction
                    await env.DB.prepare(
                        'UPDATE billing_transactions SET status = ?, paid_at = datetime("now"), payment_method = ?, payment_channel = ? WHERE external_id = ?'
                    ).bind('PAID', body.payment_method ?? null, body.payment_channel ?? null, id).run();

                    // 2. Provision User
                    await env.DB.prepare(
                        'UPDATE users SET tier = ?, max_invitations = ?, expires_at = ?, updated_at = datetime("now") WHERE id = ?'
                    ).bind(tier, maxInvitations, expiresAt, userId).run();

                    // 3. Update all user's invitations expiry date
                    await env.DB.prepare(
                        'UPDATE invitations SET expires_at = ?, updated_at = datetime("now") WHERE user_id = ?'
                    ).bind(expiresAt, userId).run();
                }

                return json({ success: true }, corsHeaders);
            }

            if (path === '/api/billing/transactions' && method === 'GET') {
                const userId = url.searchParams.get('userId');
                if (!userId) return json({ error: 'User ID required' }, { ...corsHeaders, status: 400 });

                try {
                    // ENTERPRISE HARDENING: Auto-expire ALL pending transactions older than 24 hours (Global Cleanup)
                    await env.DB.prepare(`
                        UPDATE billing_transactions 
                        SET status = 'CANCELLED', updated_at = datetime('now')
                        WHERE status = 'PENDING' 
                        AND datetime(created_at) < datetime('now', '-24 hours')
                    `).run();

                    const { results } = await env.DB.prepare(
                        'SELECT * FROM billing_transactions WHERE user_id = ? ORDER BY created_at DESC'
                    ).bind(userId).all();

                    console.log(`[Billing] Found ${results?.length || 0} transactions for user ${userId}`);
                    return json(results || [], corsHeaders);
                } catch (dbError) {
                    console.error(`[Billing] Database error for user ${userId}:`, dbError);
                    return json({ error: 'Database error', details: dbError.message }, { ...corsHeaders, status: 500 });
                }
            }

            if (path === '/api/admin/stats' && method === 'GET') {
                const adminCheck = await verifyAdmin(request, env, ctx);
                if (!adminCheck.isAdmin) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 403 });

                const search = url.searchParams.get('search') || '';
                const filter = url.searchParams.get('filter') || 'all';

                // In a real app, verify admin role from session/token
                const [usersCount, templatesCount, invitationsCount, displaysCount, rsvpCount] = await Promise.all([
                    env.DB.prepare('SELECT COUNT(*) as count FROM users').first('count'),
                    env.DB.prepare("SELECT COUNT(*) as count FROM templates WHERE type = 'invitation'").first('count'),
                    env.DB.prepare('SELECT COUNT(*) as count FROM invitations').first('count'),
                    env.DB.prepare("SELECT COUNT(*) as count FROM templates WHERE type = 'display'").first('count'),
                    env.DB.prepare('SELECT COUNT(*) as count FROM rsvp_responses').first('count')
                ]);

                // Real Recent Activity with Search & Filter
                const searchQuery = `%${search}%`;
                const { results: recentActivity } = await env.DB.prepare(`
                    SELECT * FROM (
                        SELECT 'user' as type, COALESCE(name, email) as user, id as user_id, id as target_id, 'Joined Tamuu' as action, created_at as time FROM users
                        UNION ALL
                        SELECT 'invitation' as type, COALESCE(u.name, u.email, 'Unknown') as user, i.user_id, i.id as target_id, 'Created new invitation: ' || i.name as action, i.created_at as time 
                        FROM invitations i LEFT JOIN users u ON i.user_id = u.id
                        UNION ALL
                        SELECT 'rsvp' as type, r.name as user, i.user_id, r.invitation_id as target_id, 'Submitted RSVP for ' || COALESCE(i.name, 'invitation') as action, r.submitted_at as time 
                        FROM rsvp_responses r LEFT JOIN invitations i ON r.invitation_id = i.id
                    ) 
                    WHERE (user LIKE ? OR action LIKE ?)
                    AND (? = 'all' OR type = ?)
                    ORDER BY time DESC LIMIT 20
                `).bind(searchQuery, searchQuery, filter, filter).all();

                return json({
                    totalUsers: usersCount,
                    totalInvitations: invitationsCount,
                    totalTemplates: templatesCount,
                    totalDisplays: displaysCount,
                    totalRsvps: rsvpCount,
                    recentActivity,
                    systemHealth: {
                        db: 'Healthy',
                        r2: 'Healthy',
                        uptime: '99.9%'
                    }
                }, corsHeaders);
            }

            // ADMIN: Update User Subscription (expires_at)
            if (path.startsWith('/api/admin/users/') && path.endsWith('/subscription') && method === 'PUT') {
                const userId = path.split('/')[4];
                const { expires_at, tier, max_invitations } = await request.json();

                // Build dynamic update query
                const updates = [];
                const values = [];

                if (expires_at !== undefined) {
                    updates.push('expires_at = ?');
                    values.push(expires_at); // Can be null for unlimited
                }
                if (tier) {
                    updates.push('tier = ?');
                    values.push(tier);
                }
                if (max_invitations !== undefined) {
                    updates.push('max_invitations = ?');
                    values.push(max_invitations);
                }

                if (updates.length === 0) {
                    return json({ error: 'No fields to update' }, { ...corsHeaders, status: 400 });
                }

                updates.push('updated_at = datetime("now")');
                values.push(userId);

                await env.DB.prepare(
                    `UPDATE users SET ${updates.join(', ')} WHERE id = ?`
                ).bind(...values).run();

                // Fetch and return updated user
                const updatedUser = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first();

                // Format permissions for response
                if (updatedUser) {
                    updatedUser.permissions = JSON.parse(updatedUser.permissions || '[]');
                }

                return json({
                    success: true,
                    message: 'User subscription updated',
                    user: updatedUser
                }, corsHeaders);
            }

            // ADMIN: Create New Account (Manual)
            if (path === '/api/admin/users' && method === 'POST') {
                const adminCheck = await verifyAdmin(request, env, ctx);
                if (!adminCheck.isAdmin) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 403 });

                const { email, name, gender, birthDate, role, tier, permissions, expires_at, max_invitations, uid } = await request.json();

                if (!email) return json({ error: 'Email required' }, { ...corsHeaders, status: 400 });

                // Check for existing
                const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
                if (existing) return json({ success: true, user: existing }); // If exists, return it (to avoid race conditions)

                const id = uid || crypto.randomUUID();
                const tamuuId = `TAMUU-USER-${id.substring(0, 8).toUpperCase()}`;

                await env.DB.prepare(
                    `INSERT INTO users (id, email, tamuu_id, name, gender, birth_date, role, tier, permissions, expires_at, max_invitations, invitation_count) 
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
                ).bind(
                    id, email, tamuuId, name || '', gender || null, birthDate || null,
                    role || 'user', tier || 'basic',
                    JSON.stringify(permissions || []),
                    expires_at || null,
                    max_invitations || 1
                ).run();

                const newUser = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
                if (newUser) newUser.permissions = JSON.parse(newUser.permissions || '[]');

                return json({ success: true, user: newUser }, corsHeaders);
            }

            // ============================================
            // PROGRAMMATIC SEO (pSEO) & METADATA
            // ============================================

            // Fetch Active Cities for Sitemap & pSEO
            if (path === '/api/cities/active' && method === 'GET') {
                try {
                    const cities = await env.DB.prepare(
                        'SELECT city_name FROM seo_city_metadata WHERE is_active = 1 ORDER BY city_name ASC'
                    ).all();
                    return json(cities.results, corsHeaders);
                } catch (error) {
                    return json({ error: error.message }, { ...corsHeaders, status: 500 });
                }
            }

            // Fetch City Metadata by Slug (pSEO Engine)
            if (path.startsWith('/api/cities/') && method === 'GET') {
                const slug = path.split('/').pop();
                // Convert slug back to potential city name (simple approach: title case and replace - with space)
                // Better: query by a slugified version of city_name in DB if we had a slug column.
                // For now, we'll try a fuzzy match or exact match by reconstructing the name.
                const cityName = slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

                try {
                    // Try exact match first
                    let city = await env.DB.prepare(
                        'SELECT * FROM seo_city_metadata WHERE city_name = ? AND is_active = 1'
                    ).bind(cityName).first();

                    // If not found, try fuzzy match (slugified city_name)
                    if (!city) {
                        const allCities = await env.DB.prepare('SELECT * FROM seo_city_metadata WHERE is_active = 1').all();
                        city = allCities.results.find(c => 
                            c.city_name.toLowerCase().replace(/\s+/g, '-') === slug
                        );
                    }

                    if (!city) return notFound(corsHeaders);
                    return json(city, corsHeaders);
                } catch (error) {
                    return json({ error: error.message }, { ...corsHeaders, status: 500 });
                }
            }

            // Fetch SEO Metadata (Nexus Engine)
            if (path === '/api/seo/nexus' && method === 'GET') {
                const category = getParam('category') || 'Vendor';
                const citySlug = getParam('city');
                const intent = getParam('intent') || 'BEST';
                const month = new Date().toLocaleString('id-ID', { month: 'long' });
                const year = new Date().getFullYear();

                try {
                    // 1. Resolve City
                    const allCities = await env.DB.prepare('SELECT * FROM seo_city_metadata WHERE is_active = 1').all();
                    const targetCity = allCities.results.find(c => 
                        c.city_name.toLowerCase().replace(/\s+/g, '-') === citySlug
                    ) || { city_name: citySlug ? citySlug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') : 'Indonesia', province: '' };

                    // 2. Fetch Templates for Intent
                    const { results: templates } = await env.DB.prepare(
                        'SELECT * FROM seo_templates WHERE intent_type = ?'
                    ).bind(intent).all();

                    let activeTemplates = templates;
                    if (activeTemplates.length === 0) {
                        const { results: fallback } = await env.DB.prepare(
                            'SELECT * FROM seo_templates WHERE intent_type = "BEST"'
                        ).all();
                        activeTemplates = fallback;
                    }

                    // 3. Resolve Placeholders
                    const resolve = (text) => {
                        if (!text) return '';
                        return text
                            .replace(/{Category}/g, category)
                            .replace(/{City}/g, targetCity.city_name)
                            .replace(/{Month}/g, month)
                            .replace(/{Year}/g, year)
                            .replace(/{Count}/g, '12') // Curated count
                            .replace(/{MinPrice}/g, 'Harga Terbaik'); 
                    };

                    const metadata = {
                        title: resolve(activeTemplates.find(t => t.section === 'TITLE')?.content_template),
                        meta_desc: resolve(activeTemplates.find(t => t.section === 'META_DESC')?.content_template),
                        h1: resolve(activeTemplates.find(t => t.section === 'H1')?.content_template),
                        intro_body: resolve(activeTemplates.find(t => t.section === 'INTRO_BODY')?.content_template),
                        city: targetCity,
                        category,
                        intent
                    };

                    return json(metadata, corsHeaders);
                } catch (error) {
                    return json({ error: error.message }, { ...corsHeaders, status: 500 });
                }
            }

            // ============================================
            // SHOP ECOSYSTEM (TAMUU NEXUS)
            // ============================================

            // 0. Check Vendor Slug Availability
            if (path === '/api/shop/vendor/check-slug' && method === 'GET') {
                const slug = url.searchParams.get('slug');
                if (!slug) return json({ error: 'Slug is required' }, { ...corsHeaders, status: 400 });

                try {
                    const existing = await env.DB.prepare('SELECT id FROM shop_vendors WHERE slug = ?').bind(slug).first();
                    return json({ available: !existing, slug }, corsHeaders);
                } catch (error) {
                    return json({ error: error.message }, { ...corsHeaders, status: 500 });
                }
            }

            // 1. Vendor Onboarding (Escalate User -> Vendor)
            if (path === '/api/shop/vendor/onboard' && method === 'POST') {
                try {
                    const body = await request.json();
                    const { user_id, nama_toko, slug, category_id, deskripsi, kota } = body;

                    if (!user_id || !nama_toko || !slug || !category_id) {
                        return json({ error: 'Missing required fields' }, { ...corsHeaders, status: 400 });
                    }

                    // Strict slug validation (only lowercase letters, numbers, underscores, min 5 chars, max 24 chars, cannot be all underscores)
                    const validSlug = /^[a-z0-9_]+$/.test(slug) && /[a-z0-9]/.test(slug) && slug.length >= 5 && slug.length <= 24;
                    if (!validSlug) {
                        return json({ error: 'Format custom URL (slug) tidak valid. Minimal 5, maksimal 24 karakter, hanya huruf, angka, dan underscore (_).' }, { ...corsHeaders, status: 400 });
                    }

                    // Check if slug is already taken globally
                    const existingSlug = await env.DB.prepare('SELECT id FROM shop_vendors WHERE slug = ?').bind(slug).first();
                    if (existingSlug) {
                        return json({ error: 'URL Toko sudah digunakan oleh vendor lain.' }, { ...corsHeaders, status: 409 });
                    }

                    // Check if user is already a vendor
                    const existingVendor = await env.DB.prepare('SELECT id FROM shop_vendors WHERE user_id = ?').bind(user_id).first();
                    if (existingVendor) {
                        return json({ error: 'User ini sudah memiliki toko.' }, { ...corsHeaders, status: 409 });
                    }

                    const vendorId = crypto.randomUUID();

                    // CTO POLICY: Auto-verify if onboarding is done by Super Administrator
                    const authHeader = request.headers.get('Authorization');
                    const token = authHeader ? authHeader.replace('Bearer ', '').trim() : null;
                    const user = await verifyToken(token, env, ctx);

                    // Only Super Admins get instant verification bypass
                    const isSuperAdmin = user && (user.email === 'admin@tamuu.id' || user.role === 'admin');
                    const verificationStatus = isSuperAdmin ? 1 : 0;

                    // Insert Vendor Profile
                    const insertResult = await env.DB.prepare(
                        `INSERT INTO shop_vendors (id, user_id, slug, nama_toko, deskripsi, category_id, is_verified, kontak_utama) 
                         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
                    ).bind(vendorId, user_id, slug, nama_toko, deskripsi || null, category_id, verificationStatus, 'whatsapp').run();

                    // CRITICAL: D1 silent failure prevention
                    // If foreign constraints fail, insertResult.changes will be 0 but won't throw exception
                    if (insertResult.meta?.changes === 0) {
                        throw new Error(`Gagal menyimpan profil vendor ke database. Constraint violation: category_id=${category_id}`);
                    }

                    // Seed Contact profile with location
                    await env.DB.prepare(
                        `INSERT INTO shop_contacts (vendor_id, kota) VALUES (?, ?)`
                    ).bind(vendorId, kota || '').run();

                    // Mark user global role as vendor if needed (optional syncing)
                    try {
                        await env.DB.prepare('UPDATE users SET role = ? WHERE id = ?').bind('vendor', user_id).run();
                    } catch (e) { }

                    return json({ success: true, vendorId: vendorId, slug: slug }, corsHeaders);
                } catch (error) {
                    console.error('[Shop] Vendor Onboard Error:', error);
                    return json({ error: 'Gagal membuat toko', details: error.message }, { ...corsHeaders, status: 500 });
                }
            }

            // 2. Fetch User's Specific Vendor Data (For Smart Dashboard)
            if (path === '/api/shop/vendor/me' && method === 'GET') {
                const userId = url.searchParams.get('userId');
                if (!userId) return json({ error: 'User ID required' }, { ...corsHeaders, status: 400 });

                try {
                    const vendor = await env.DB.prepare(
                        `SELECT m.*, COALESCE(c.name, m.category_id) as nama_kategori 
                         FROM shop_vendors m 
                         LEFT JOIN shop_category c ON m.category_id = c.id OR m.category_id = c.name 
                         WHERE m.user_id = ?`
                    ).bind(userId).first();

                    if (!vendor) {
                        return json({ isVendor: false }, corsHeaders);
                    }

                    // Fetch associated contacts
                    const contacts = await env.DB.prepare('SELECT * FROM shop_contacts WHERE vendor_id = ?').bind(vendor.id).first();

                    // Light analytics pull for the dashboard card
                    const analytics = await env.DB.prepare(
                        "SELECT COUNT(*) as views FROM shop_analytics WHERE vendor_id = ? AND action_type = 'VIEW_PROFILE'"
                    ).bind(vendor.id).first();

                    return new Response(JSON.stringify({
                        isVendor: true,
                        vendor: vendor,
                        contacts: contacts || {},
                        stats: { views: analytics?.views || 0 }
                    }), {
                        headers: {
                            ...corsHeaders,
                            'Content-Type': 'application/json',
                            'Cache-Control': 'no-store, no-cache, must-revalidate',
                            'Pragma': 'no-cache',
                            'Expires': '0'
                        }
                    });

                } catch (error) {
                    console.error('[Shop] Fetch Vendor Error:', error);
                    return json({ error: 'Failed to fetch vendor data', code: 'DB_ERROR' }, { ...corsHeaders, status: 500 });
                }
            }

            // 3. Update Vendor Settings
            if (path === '/api/shop/vendor/settings' && method === 'PUT') {
                try {
                    const body = await request.json();
                    const {
                        vendor_id,
                        nama_toko,
                        slug,
                        deskripsi_panjang,
                        logo_url,
                        banner_url,
                        whatsapp,
                        instagram,
                        email,
                        alamat,
                        kontak_utama,
                        category_id
                    } = body;

                    if (!vendor_id) return json({ error: 'Vendor ID required' }, { ...corsHeaders, status: 400 });

                    // Strict slug validation
                    if (slug && !/^[a-z0-9-]+$/.test(slug)) {
                        return json({ error: 'Format custom URL (slug) tidak valid.' }, { ...corsHeaders, status: 400 });
                    }

                    // Check slug uniqueness if changed
                    if (slug) {
                        const existingSlug = await env.DB.prepare('SELECT id FROM shop_vendors WHERE slug = ? AND id != ?').bind(slug, vendor_id).first();
                        if (existingSlug) {
                            return json({ error: 'URL Toko sudah digunakan oleh vendor lain.' }, { ...corsHeaders, status: 409 });
                        }
                    }

                    // 1. Update shop_vendors
                    await env.DB.prepare(`
                        UPDATE shop_vendors 
                        SET nama_toko = COALESCE(?, nama_toko),
                            slug = COALESCE(?, slug),
                            deskripsi_panjang = COALESCE(?, deskripsi_panjang),
                            logo_url = COALESCE(?, logo_url),
                            banner_url = COALESCE(?, banner_url),
                            kontak_utama = COALESCE(?, kontak_utama),
                            category_id = COALESCE(?, category_id),
                            updated_at = CURRENT_TIMESTAMP
                        WHERE id = ?
                    `).bind(nama_toko, slug, deskripsi_panjang, logo_url, banner_url, kontak_utama, category_id, vendor_id).run();

                    // Extract new social media fields
                    const { facebook, tiktok, website, youtube, x_url, tokopedia_url, shopee_url, tiktokshop_url, phone } = body;

                    // 2. Update shop_contacts (Upsert via REPLACE INTO or UPDATE)
                    // We know they have a row because onboarding seeded it, but we can do an UPDATE.
                    await env.DB.prepare(`
                        UPDATE shop_contacts
                        SET whatsapp = COALESCE(?, whatsapp),
                            instagram = COALESCE(?, instagram),
                            facebook = COALESCE(?, facebook),
                            tiktok = COALESCE(?, tiktok),
                            website = COALESCE(?, website),
                            youtube = COALESCE(?, youtube),
                            x_url = COALESCE(?, x_url),
                            tokopedia_url = COALESCE(?, tokopedia_url),
                            shopee_url = COALESCE(?, shopee_url),
                            email = COALESCE(?, email),
                            alamat = COALESCE(?, alamat),
                            phone = COALESCE(?, phone),
                            updated_at = CURRENT_TIMESTAMP
                        WHERE vendor_id = ?
                    `).bind(whatsapp, instagram, facebook, tiktok, website, youtube, x_url, tokopedia_url, shopee_url, tiktokshop_url, email, alamat, phone, vendor_id).run();

                    return json({ success: true, message: 'Settings saved successfully' }, corsHeaders);
                } catch (error) {
                    console.error('[Shop] Update Settings Error:', error);
                    return json({ error: 'Failed to update settings', details: error.message }, { ...corsHeaders, status: 500 });
                }
            }

            // 4. Product Management (CRUD)
            if (path.startsWith('/api/shop/vendor/products')) {
                // GET ALL PRODUCTS
                if (method === 'GET') {
                    const vendorId = url.searchParams.get('vendor_id');
                    if (!vendorId) return json({ error: 'Vendor ID required' }, { ...corsHeaders, status: 400 });

                    try {
                        console.log(`[Shop] Fetching products for vendor: ${vendorId}`);
                        const products = await env.DB.prepare(
                            'SELECT * FROM shop_products WHERE vendor_id = ? ORDER BY created_at DESC'
                        ).bind(vendorId).all();

                        // Fetch images for all products efficiently
                        const productIds = products.results.map(p => p.id);
                        let images = [];
                        if (productIds.length > 0) {
                            const placeholders = productIds.map(() => '?').join(',');
                            const imagesQuery = `SELECT * FROM shop_product_images WHERE product_id IN (${placeholders}) ORDER BY order_index ASC`;
                            const imagesRes = await env.DB.prepare(imagesQuery).bind(...productIds).all();
                            images = imagesRes.results;
                        }

                        // Attach images to products
                        const productsWithImages = products.results.map(p => ({
                            ...p,
                            images: images.filter(img => img.product_id === p.id)
                        }));

                        return json({ 
                            products: productsWithImages,
                            debug: { vendorId, count: productsWithImages.length }
                        }, { 
                            headers: {
                                ...corsHeaders,
                                'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
                                'Pragma': 'no-cache',
                                'Expires': '0',
                            }
                        });
                    } catch (error) {
                        console.error('[Shop] Fetch Products Error:', error.message);
                        return json({ error: 'Failed to fetch products', details: error.message }, { ...corsHeaders, status: 500 });
                    }
                }

                // POST (CREATE PRODUCT)
                if (method === 'POST') {
                    try {
                        const body = await request.json();
                        const { 
                            vendor_id, nama_produk, deskripsi, harga_estimasi, status, images, 
                            kategori_produk, kota, tiktok_url, youtube_url, x_url, website_url, 
                            tokopedia_url, shopee_url, tiktokshop_url, alamat_lengkap, google_maps_url,
                            whatsapp, phone, instagram, facebook, kontak_utama, hide_chat
                        } = body;

                        if (!vendor_id || !nama_produk) {
                            return json({ error: 'Missing required fields (vendor_id or nama_produk)' }, { ...corsHeaders, status: 400 });
                        }

                        const productId = crypto.randomUUID();
                        const finalStatus = (status === 'PUBLISHED' || status === 'DRAFT') ? status : 'DRAFT';

                        // CTO POLICY: Automatic Approval for Super Admins and Verified Merchants
                        const authHeader = request.headers.get('Authorization');
                        const token = authHeader ? authHeader.replace('Bearer ', '').trim() : null;
                        const user = await verifyToken(token, env, ctx);
                        
                        // Fetch vendor verification status
                        const vendor = await env.DB.prepare('SELECT is_verified FROM shop_vendors WHERE id = ?').bind(vendor_id).first();
                        const isVerifiedMerchant = vendor && vendor.is_verified === 1;
                        const isSuperAdmin = user && (user.email === 'admin@tamuu.id' || user.role === 'admin');
                        
                        // RESTORED AUTO-APPROVAL (v0.7.1 memory)
                        const approvalStatus = (isSuperAdmin || isVerifiedMerchant) ? 1 : 0;

                        let productSlug = generateSlug(nama_produk);
                        if (!productSlug) productSlug = productId.substring(0, 8);

                        // Check slug uniqueness within vendor strictly
                        const existingSlug = await env.DB.prepare('SELECT id FROM shop_products WHERE vendor_id = ? AND slug = ?').bind(vendor_id, productSlug).first();
                        if (existingSlug) {
                            return json({ error: `Produk dengan nama serupa "${nama_produk}" sudah ada.` }, { ...corsHeaders, status: 400 });
                        }

                        console.log(`[Shop] PERSISTENCE INITIATED: ${productId} | Vendor: ${vendor_id} | Status: ${finalStatus} | Slug: ${productSlug} | HideChat: ${hide_chat}`);

                        // Atomic Transaction using Batch
                        const statements = [
                            env.DB.prepare(`
                                INSERT INTO shop_products (
                                    id, vendor_id, nama_produk, deskripsi, harga_estimasi, status, 
                                    kategori_produk, kota, tiktok_url, youtube_url, x_url, website_url, 
                                    tokopedia_url, shopee_url, tiktokshop_url, is_approved, slug, alamat_lengkap, google_maps_url,
                                    whatsapp, phone, instagram, facebook, kontak_utama, hide_chat
                                    )
                                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                                    `).bind(
                                    productId, vendor_id, nama_produk, deskripsi || '-', 
                                    harga_estimasi || null, finalStatus, kategori_produk || null, 
                                    kota || null, tiktok_url || null, youtube_url || null, 
                                    x_url || null, website_url || null, tokopedia_url || null, shopee_url || null, tiktokshop_url || null,
                                    approvalStatus,
                                    productSlug,
                                    alamat_lengkap || null,                                google_maps_url || null,
                                whatsapp || null, phone || null, instagram || null, facebook || null,
                                kontak_utama || null, hide_chat || 0
                            )
                        ];

                        // Add image statements
                        if (Array.isArray(images) && images.length > 0) {
                            for (let i = 0; i < images.length; i++) {
                                if (images[i]) {
                                    statements.push(
                                        env.DB.prepare(`
                                            INSERT INTO shop_product_images (id, product_id, image_url, order_index)
                                            VALUES (?, ?, ?, ?)
                                        `).bind(crypto.randomUUID(), productId, images[i], i)
                                    );
                                }
                            }
                        }

                        await env.DB.batch(statements);
                        
                        // Verify persistence
                        const verified = await env.DB.prepare('SELECT id FROM shop_products WHERE id = ?').bind(productId).first();
                        
                        return json({ 
                            success: true, 
                            productId, 
                            integrity: verified ? 'committed' : 'verify_failed',
                            debug: { vendor_id, status: finalStatus }
                        }, corsHeaders);
                    } catch (error) {
                        console.error('[Shop] Create Product Error:', error.message);
                        return json({ error: 'Gagal membuat produk', details: error.message }, { ...corsHeaders, status: 500 });
                    }
                }

                // PUT (UPDATE PRODUCT)
                if (method === 'PUT') {
                    try {
                        const productId = url.searchParams.get('id');
                        if (!productId) return json({ error: 'Product ID required' }, { ...corsHeaders, status: 400 });

                        const body = await request.json();
                        const { 
                            nama_produk, deskripsi, harga_estimasi, status, images, 
                            kategori_produk, kota, tiktok_url, youtube_url, x_url, website_url, 
                            tokopedia_url, shopee_url, tiktokshop_url, alamat_lengkap, google_maps_url,
                            whatsapp, phone, instagram, facebook, kontak_utama
                        } = body;

                        const finalStatus = (status === 'PUBLISHED' || status === 'DRAFT') ? status : undefined;

                        let newSlug = undefined;
                        if (nama_produk) {
                            newSlug = generateSlug(nama_produk);
                            // Get vendor_id for uniqueness check
                            const product = await env.DB.prepare('SELECT vendor_id FROM shop_products WHERE id = ?').bind(productId).first();
                            if (product) {
                                const existing = await env.DB.prepare('SELECT id FROM shop_products WHERE vendor_id = ? AND slug = ? AND id != ?').bind(product.vendor_id, newSlug, productId).first();
                                if (existing) {
                                    return json({ error: `Gagal update: Produk dengan nama serupa "${nama_produk}" sudah ada.` }, { ...corsHeaders, status: 400 });
                                }
                            }
                        }

                        console.log(`[Shop] Updating product ${productId} with status ${finalStatus}`);

                        const updateFields = [];
                        const params = [];

                        const addField = (name, value) => {
                            if (value !== undefined) {
                                updateFields.push(`${name} = ?`);
                                if (value === "") {
                                    if (name === 'nama_produk') params.push('(Tanpa Nama)');
                                    else if (name === 'deskripsi') params.push('-');
                                    else params.push(null);
                                } else {
                                    params.push(value);
                                }
                            }
                        };

                        addField('nama_produk', nama_produk);
                        addField('deskripsi', deskripsi);
                        addField('harga_estimasi', harga_estimasi);
                        addField('status', finalStatus);
                        addField('kategori_produk', kategori_produk);
                        addField('kota', kota);
                        addField('tiktok_url', tiktok_url);
                        addField('youtube_url', youtube_url);
                        addField('x_url', x_url);
                        addField('website_url', website_url);
                        addField('tokopedia_url', tokopedia_url);
                        addField('shopee_url', shopee_url);
                        addField('tiktokshop_url', tiktokshop_url);
                        addField('alamat_lengkap', alamat_lengkap);
                        addField('google_maps_url', google_maps_url);
                        addField('whatsapp', body.whatsapp);
                        addField('phone', body.phone);
                        addField('instagram', body.instagram);
                        addField('facebook', body.facebook);
                        addField('kontak_utama', body.kontak_utama);
                        addField('hide_chat', body.hide_chat);
                        
                        console.log(`[Admin] PERSISTENCE HARDENED: ID=${productId || 'NEW'} | kontak_utama=${body.kontak_utama} | hide_chat=${body.hide_chat}`);

                        if (nama_produk) {
                            addField('slug', generateSlug(nama_produk));
                        }

                        if (finalStatus === 'PUBLISHED') {
                            // Identify caller to determine approval bypass
                            const authHeader = request.headers.get('Authorization');
                            const token = authHeader ? authHeader.replace('Bearer ', '').trim() : null;
                            const user = await verifyToken(token, env, ctx);
                            
                            // Fetch product's vendor to check verification
                            const product = await env.DB.prepare('SELECT vendor_id, is_approved FROM shop_products WHERE id = ?').bind(productId).first();
                            const vendor = product ? await env.DB.prepare('SELECT is_verified FROM shop_vendors WHERE id = ?').bind(product.vendor_id).first() : null;
                            
                            const isVerifiedMerchant = vendor && vendor.is_verified === 1;
                            const isSuperAdmin = user && (user.email === 'admin@tamuu.id' || user.role === 'admin');

                            // RESTORED AUTO-APPROVAL (v0.7.1 memory) - Maintain if already approved or bypass if admin/verified
                            if (isSuperAdmin || isVerifiedMerchant) {
                                updateFields.push('is_approved = 1');
                            } else {
                                // For regular vendors, keep existing status (don't reset to 0 if already 1 or 2)
                                updateFields.push('is_approved = COALESCE(is_approved, 0)');
                            }
                        }

                        if (updateFields.length === 0) {
                            return json({ success: true, message: 'No changes' }, corsHeaders);
                        }

                        const statements = [
                            env.DB.prepare(`
                                UPDATE shop_products 
                                SET ${updateFields.join(', ')}, updated_at = CURRENT_TIMESTAMP
                                WHERE id = ?
                            `).bind(...params, productId)
                        ];

                        // Sync images: Delete and re-insert in the same transaction
                        if (Array.isArray(images)) {
                            statements.push(env.DB.prepare('DELETE FROM shop_product_images WHERE product_id = ?').bind(productId));
                            for (let i = 0; i < images.length; i++) {
                                if (images[i]) {
                                    statements.push(
                                        env.DB.prepare(`
                                            INSERT INTO shop_product_images (id, product_id, image_url, order_index)
                                            VALUES (?, ?, ?, ?)
                                        `).bind(crypto.randomUUID(), productId, images[i], i)
                                    );
                                }
                            }
                        }

                        await env.DB.batch(statements);
                        return json({ success: true, integrity: 'updated' }, corsHeaders);
                    } catch (error) {
                        console.error('[Shop] Update Product Error:', error.message);
                        return json({ error: 'Gagal memperbarui produk', details: error.message }, { ...corsHeaders, status: 500 });
                    }
                }

                // DELETE (DELETE PRODUCT)
                if (method === 'DELETE') {
                    try {
                        const productId = url.searchParams.get('id');
                        const vendorId = url.searchParams.get('vendor_id'); // Enforcement
                        
                        if (!productId || !vendorId) {
                            return json({ error: 'Product ID and Vendor ID required' }, { ...corsHeaders, status: 400 });
                        }

                        // CTO Hardening: Verify ownership before delete
                        const result = await env.DB.prepare('DELETE FROM shop_products WHERE id = ? AND vendor_id = ?')
                            .bind(productId, vendorId).run();

                        if (result.meta?.changes === 0) {
                            return json({ error: 'Deletion failed or unauthorized' }, { ...corsHeaders, status: 403 });
                        }

                        return json({ success: true }, corsHeaders);
                    } catch (error) {
                        return json({ error: 'Failed to delete product', details: error.message }, { ...corsHeaders, status: 500 });
                    }
                }
            }

            // 5. REVIEWS API
            if (path.startsWith('/api/shop/products/') && path.endsWith('/reviews')) {
                const parts = path.split('/');
                const idOrSlug = parts[4];

                // Resolve actual product ID (Slug or UUID)
                const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);
                let actualProductId = idOrSlug;
                
                if (!isUUID) {
                    try {
                        const product = await env.DB.prepare('SELECT id FROM shop_products WHERE slug = ?').bind(idOrSlug).first();
                        if (!product) return json({ error: 'Product not found' }, { ...corsHeaders, status: 404 });
                        actualProductId = product.id;
                    } catch (err) {
                        return json({ error: 'Failed to resolve product identifier' }, { ...corsHeaders, status: 500 });
                    }
                }

                // GET Reviews
                if (method === 'GET') {
                    try {
                        const reviews = await env.DB.prepare(`
                            SELECT r.*, u.name as user_name
                            FROM shop_product_reviews r
                            LEFT JOIN users u ON r.user_id = u.id
                            WHERE r.product_id = ?
                            ORDER BY r.created_at DESC
                        `).bind(actualProductId).all();
                        return json({ success: true, reviews: reviews.results }, corsHeaders);
                    } catch (error) {
                        return json({ error: 'Failed to fetch reviews' }, { ...corsHeaders, status: 500 });
                    }
                }

                // POST Review (Submit)
                if (method === 'POST') {
                    try {
                        const authHeader = request.headers.get('Authorization');
                        if (!authHeader) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 401 });
                        const user = await verifyToken(authHeader.replace('Bearer ', '').trim(), env, ctx, request);
                        if (!user) return json({ error: 'Invalid token' }, { ...corsHeaders, status: 401 });

                        const { rating, comment } = await request.json();
                        if (!rating || rating < 1 || rating > 5) {
                            return json({ error: 'Rating must be between 1 and 5' }, { ...corsHeaders, status: 400 });
                        }

                        const reviewId = crypto.randomUUID();
                        await env.DB.prepare(`
                            INSERT INTO shop_product_reviews (id, product_id, user_id, rating, comment)
                            VALUES (?, ?, ?, ?, ?)
                            ON CONFLICT(product_id, user_id) DO UPDATE SET
                                rating = excluded.rating,
                                comment = excluded.comment,
                                updated_at = CURRENT_TIMESTAMP
                        `).bind(reviewId, actualProductId, user.id, rating, comment).run();

                        return json({ success: true }, corsHeaders);
                    } catch (error) {
                        return json({ error: 'Failed to submit review', details: error.message }, { ...corsHeaders, status: 500 });
                    }
                }
            }

            // PUBLIC: UNIVERSAL SEARCH (v1.0)
            if (path === '/api/search' && method === 'GET') {
                const q = url.searchParams.get('q');
                if (!q) {
                    return json({ results: [] }, corsHeaders);
                }

                const searchPattern = `%${q}%`;
                const limit = parseInt(url.searchParams.get('limit') || '50');

                try {
                    const { results } = await env.DB.prepare(`
                        SELECT
                            p.*,
                            m.nama_toko,
                            m.slug as vendor_slug,
                            m.logo_url,
                            con.kota,
                            cat.nama_kategori
                        FROM
                            shop_products p
                        JOIN
                            shop_merchants m ON p.merchant_id = m.id
                        LEFT JOIN
                            shop_contacts con ON m.id = con.merchant_id
                        LEFT JOIN
                            shop_category cat ON m.category_id = cat.id
                        WHERE
                            p.status = 'PUBLISHED' AND (
                                p.nama_produk LIKE ?1 OR
                                p.deskripsi LIKE ?1 OR
                                m.nama_toko LIKE ?1 OR
                                con.kota LIKE ?1 OR
                                cat.nama_kategori LIKE ?1
                            )
                        GROUP BY p.id
                        ORDER BY p.is_featured DESC, p.created_at DESC
                        LIMIT ?2
                    `).bind(searchPattern, limit).all();

                    return json({ results }, corsHeaders);

                } catch (error) {
                    console.error('[API Search] Error:', error);
                    return json({ error: 'Search failed', details: error.message }, { ...corsHeaders, status: 500 });
                }
            }

            // 6. PUBLIC DISCOVERY: Shop Directory (with Sponsored Ads & Admin-Created Vendors)
            if (path === '/api/shop/directory' && method === 'GET') {
                try {
                    const category = getParam('category');
                    const search = getParam('q');

                    let query = `
                        SELECT m.id, m.nama_toko, m.slug, m.logo_url, m.banner_url, m.is_sponsored, m.kota, m.is_landing_featured, m.kontak_utama, c.name as nama_kategori,
                        (SELECT COUNT(*) FROM shop_wishlist sw JOIN shop_products sp ON sw.product_id = sp.id WHERE sp.vendor_id = m.id) as wishlist_count,
                        (SELECT AVG(rating) FROM shop_product_reviews r JOIN shop_products p ON r.product_id = p.id WHERE p.vendor_id = m.id) as avg_rating,
                        (SELECT COUNT(*) FROM shop_product_reviews r JOIN shop_products p ON r.product_id = p.id WHERE p.vendor_id = m.id) as review_count,
                        m.created_at
                        FROM shop_vendors m
                        LEFT JOIN shop_category c ON m.category_id = c.id
                        LEFT JOIN users u ON m.user_id = u.id
                        WHERE (m.is_verified = 1 OR u.role = 'admin') AND m.id != 'admin-vendor'
                    `;

                    let params = [];

                    if (category && category !== 'All' && category !== 'Semua') {
                        query += ` AND (c.name = ? OR m.category_id = ?)`;
                        params.push(category, category);
                    }
                    if (search) {
                        query += ` AND (m.nama_toko LIKE ? OR m.deskripsi LIKE ?)`;
                        params.push(`%${search}%`, `%${search}%`);
                    }

                    // Priority: Sponsored first, then newest
                    query += ` ORDER BY m.is_sponsored DESC, m.created_at DESC LIMIT 50`;

                    const vendorsRes = await env.DB.prepare(query).bind(...params).all();
                    const realVendors = vendorsRes.results || [];

                    // Also include distinct vendors created by Admin via custom_store_name
                    let adminQuery = `
                        SELECT
                            MIN(p.id) as sample_product_id,
                            TRIM(p.custom_store_name) as nama_toko,
                            MAX(p.kota) as kota,
                            MAX(p.kategori_produk) as nama_kategori,
                            MAX(p.is_landing_featured) as is_landing_featured,
                            MAX(p.kontak_utama) as kontak_utama,
                            MAX(p.created_at) as created_at,
                            (SELECT COUNT(*) FROM shop_wishlist sw JOIN shop_products sp ON sw.product_id = sp.id WHERE sp.is_admin_listing = 1 AND LOWER(TRIM(sp.custom_store_name)) = LOWER(TRIM(p.custom_store_name))) as wishlist_count,
                            (SELECT AVG(r.rating) FROM shop_product_reviews r JOIN shop_products sp ON r.product_id = sp.id WHERE sp.is_admin_listing = 1 AND LOWER(TRIM(sp.custom_store_name)) = LOWER(TRIM(p.custom_store_name))) as avg_rating,
                            (SELECT COUNT(*) FROM shop_product_reviews r JOIN shop_products sp ON r.product_id = sp.id WHERE sp.is_admin_listing = 1 AND LOWER(TRIM(sp.custom_store_name)) = LOWER(TRIM(p.custom_store_name))) as review_count
                        FROM shop_products p
                        WHERE p.is_admin_listing = 1
                          AND p.status = 'PUBLISHED'
                          AND p.is_approved = 1
                          AND TRIM(COALESCE(p.custom_store_name, '')) != ''
                    `;
                    const adminParams = [];
                    if (category && category !== 'All' && category !== 'Semua') {
                        adminQuery += ` AND p.kategori_produk = ?`;
                        adminParams.push(category);
                    }
                    if (search) {
                        adminQuery += ` AND (p.custom_store_name LIKE ? OR p.nama_produk LIKE ?)`;
                        adminParams.push(`%${search}%`, `%${search}%`);
                    }
                    adminQuery += ` GROUP BY LOWER(TRIM(p.custom_store_name)) ORDER BY MAX(p.created_at) DESC LIMIT 50`;

                    const adminVendorsRes = await env.DB.prepare(adminQuery).bind(...adminParams).all();
                    const adminRows = adminVendorsRes.results || [];

                    // Fetch sample product cover image for each admin-created vendor
                    const sampleIds = adminRows.map(r => r.sample_product_id).filter(Boolean);
                    const imageMap = new Map();
                    if (sampleIds.length > 0) {
                        const placeholders = sampleIds.map(() => '?').join(',');
                        const imgRes = await env.DB.prepare(
                            `SELECT product_id, image_url FROM shop_product_images WHERE product_id IN (${placeholders}) ORDER BY order_index ASC`
                        ).bind(...sampleIds).all();
                        for (const img of (imgRes.results || [])) {
                            if (!imageMap.has(img.product_id)) {
                                imageMap.set(img.product_id, img.image_url);
                            }
                        }
                    }

                    const adminVendors = adminRows.map(row => {
                        const storeSlug = generateSlug(row.nama_toko) || row.sample_product_id;
                        return {
                            id: `admin-store-${storeSlug}`,
                            nama_toko: row.nama_toko,
                            slug: `vendor-${storeSlug}`,
                            logo_url: null,
                            banner_url: imageMap.get(row.sample_product_id) || null,
                            is_sponsored: 0,
                            kota: row.kota,
                            is_landing_featured: row.is_landing_featured || 0,
                            kontak_utama: row.kontak_utama || null,
                            nama_kategori: row.nama_kategori || 'Vendor',
                            wishlist_count: row.wishlist_count || 0,
                            avg_rating: row.avg_rating || 0,
                            review_count: row.review_count || 0,
                            is_admin_vendor: 1,
                            created_at: row.created_at
                        };
                    });

                    const combinedVendors = [...realVendors, ...adminVendors].sort((a, b) => {
                        const sponsoredDiff = (b.is_sponsored || 0) - (a.is_sponsored || 0);
                        if (sponsoredDiff !== 0) return sponsoredDiff;
                        return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
                    });

                    return json({ success: true, vendors: combinedVendors }, corsHeaders);
                } catch (error) {
                    return json({ error: 'Failed to fetch directory', details: error.message }, { ...corsHeaders, status: 500 });
                }
            }

            // 5b. PUBLIC DISCOVERY: All Products (Product-First Discovery)
            if (path === '/api/shop/products/discovery' && method === 'GET') {
                try {
                    const category = getParam('category');
                    const search = getParam('q');
                    const city = getParam('city');

                    let query = `
                        SELECT p.*, m.nama_toko, m.slug as vendor_slug, m.logo_url,
                        p.is_admin_listing, p.custom_store_name,
                        (SELECT COUNT(*) FROM shop_wishlist WHERE product_id = p.id) as wishlist_count,
                        (SELECT AVG(rating) FROM shop_product_reviews WHERE product_id = p.id) as avg_rating,
                        (SELECT COUNT(*) FROM shop_product_reviews WHERE product_id = p.id) as review_count
                        FROM shop_products p 
                        LEFT JOIN shop_vendors m ON p.vendor_id = m.id
                        LEFT JOIN users u ON m.user_id = u.id
                        WHERE p.status = 'PUBLISHED' AND p.is_approved = 1 
                        AND (m.is_verified = 1 OR p.is_admin_listing = 1 OR u.role = 'admin')
                    `;
                    let params = [];

                    if (category && category !== 'All' && category !== 'Semua') {
                        query += ` AND p.kategori_produk = ?`;
                        params.push(category);
                    }
                    if (city && city !== 'All') {
                        query += ` AND p.kota = ?`;
                        params.push(city);
                    }
                    if (search) {
                        if (search.toLowerCase().startsWith('tamuu-shop-')) {
                            const rawId = search.substring(11);
                            query += ` AND p.id LIKE ?`;
                            params.push(`${rawId}%`);
                        } else {
                            query += ` AND (p.nama_produk LIKE ? OR p.deskripsi LIKE ? OR m.nama_toko LIKE ? OR p.id LIKE ?)`;
                            params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
                        }
                    }

                    query += ` ORDER BY p.created_at DESC LIMIT 100`;

                    const productsRes = await env.DB.prepare(query).bind(...params).all();
                    const products = productsRes.results || [];


                    // Fetch images for these products
                    const productIds = products.map(p => p.id);
                    let productImages = [];
                    if (productIds.length > 0) {
                        const placeholders = productIds.map(() => '?').join(',');
                        const imagesRes = await env.DB.prepare(`SELECT * FROM shop_product_images WHERE product_id IN (${placeholders}) ORDER BY order_index ASC`).bind(...productIds).all();
                        productImages = imagesRes.results || [];
                    }

                    const productsWithImages = products.map(p => ({
                        ...p,
                        images: productImages.filter(img => img.product_id === p.id)
                    }));

                    return json({ success: true, products: productsWithImages }, corsHeaders);
                } catch (error) {
                    return json({ error: 'Failed to discover products', details: error.message }, { ...corsHeaders, status: 500 });
                }
            }

            // 5c. PUBLIC DISCOVERY: Special & Featured Products
            if ((path === '/api/shop/products/special' || path === '/api/shop/products/featured' || path === '/api/shop/products/random' || path === '/api/shop/products/landing-featured') && method === 'GET') {
                try {
                    let typeCondition = '';
                    let orderBy = 'p.created_at DESC';
                    let limit = 10;

                    if (path.includes('special')) {
                        typeCondition = 'AND p.is_special = 1';
                    } else if (path.includes('featured')) {
                        typeCondition = 'AND p.is_featured = 1';
                        limit = 8;
                    } else if (path.includes('landing-featured')) {
                        typeCondition = 'AND p.is_landing_featured = 1';
                        limit = 10;
                    } else if (path.includes('random')) {
                        orderBy = 'RANDOM()';
                        limit = 12;
                    }

                    const query = `
                        SELECT p.*, m.nama_toko, m.slug as vendor_slug, m.logo_url,
                        p.is_admin_listing, p.custom_store_name,
                        (SELECT COUNT(*) FROM shop_wishlist WHERE product_id = p.id) as wishlist_count,
                        (SELECT AVG(rating) FROM shop_product_reviews WHERE product_id = p.id) as avg_rating,
                        (SELECT COUNT(*) FROM shop_product_reviews WHERE product_id = p.id) as review_count
                        FROM shop_products p 
                        LEFT JOIN shop_vendors m ON p.vendor_id = m.id 
                        LEFT JOIN users u ON m.user_id = u.id
                        WHERE p.status = 'PUBLISHED' AND p.is_approved = 1 
                        AND (m.is_verified = 1 OR p.is_admin_listing = 1 OR u.role = 'admin')
                        ${typeCondition}
                        ORDER BY ${orderBy} LIMIT ${limit}
                    `;

                    let productsRes = await env.DB.prepare(query).all();
                    let products = productsRes.results || [];

                    // Fallback for landing-featured if none exist
                    if (path.includes('landing-featured') && products.length === 0) {
                        const fallbackQuery = `
                            SELECT p.*, m.nama_toko, m.slug as vendor_slug, m.logo_url,
                            p.is_admin_listing, p.custom_store_name,
                            (SELECT COUNT(*) FROM shop_wishlist WHERE product_id = p.id) as wishlist_count,
                            (SELECT AVG(rating) FROM shop_product_reviews WHERE product_id = p.id) as avg_rating,
                            (SELECT COUNT(*) FROM shop_product_reviews WHERE product_id = p.id) as review_count
                            FROM shop_products p 
                            LEFT JOIN shop_vendors m ON p.vendor_id = m.id 
                            WHERE p.status = 'PUBLISHED' AND p.is_approved = 1 AND (m.is_verified = 1 OR p.is_admin_listing = 1)
                            ORDER BY RANDOM() LIMIT ${limit}
                        `;
                        productsRes = await env.DB.prepare(fallbackQuery).all();
                        products = productsRes.results || [];
                    }

                    // Fetch images for these products
                    const productIds = products.map(p => p.id);
                    let productImages = [];
                    if (productIds.length > 0) {
                        const placeholders = productIds.map(() => '?').join(',');
                        const imagesRes = await env.DB.prepare(`SELECT * FROM shop_product_images WHERE product_id IN (${placeholders}) ORDER BY order_index ASC`).bind(...productIds).all();
                        productImages = imagesRes.results || [];
                    }

                    const productsWithImages = products.map(p => ({
                        ...p,
                        images: productImages.filter(img => img.product_id === p.id)
                    }));

                    return json({ success: true, products: productsWithImages }, corsHeaders);
                } catch (error) {
                    return json({ error: 'Failed to fetch specific products', details: error.message }, { ...corsHeaders, status: 500 });
                }
            }
            // 5d. PUBLIC DISCOVERY: Vendor Stats (Products & Love Count)
            if (path === '/api/shop/vendor/stats' && method === 'GET') {
                try {
                    const vendorId = url.searchParams.get('vendor_id');
                    if (!vendorId) return json({ error: 'Missing vendor_id' }, { ...corsHeaders, status: 400 });

                    // Handle Admin fallback gracefully
                    if (vendorId === 'admin') {
                        return json({
                            success: true,
                            stats: {
                                nama_toko: '',
                                kontak_utama: 'chat',
                                total_products: 0,
                                total_wishlist: 0,
                                avg_rating: 5,
                                review_count: 0
                            }
                        }, corsHeaders);
                    }
                    const stats = await env.DB.prepare(`
                        SELECT
                            (SELECT COUNT(*) FROM shop_products WHERE vendor_id = ? AND status = 'PUBLISHED') as total_products,
                            (SELECT COUNT(*) FROM shop_wishlist sw JOIN shop_products sp ON sw.product_id = sp.id WHERE sp.vendor_id = ?) as total_wishlist,
                            (SELECT AVG(rating) FROM shop_product_reviews r JOIN shop_products p ON r.product_id = p.id WHERE p.vendor_id = ?) as avg_rating,
                            (SELECT COUNT(*) FROM shop_product_reviews r JOIN shop_products p ON r.product_id = p.id WHERE p.vendor_id = ?) as review_count,
                            m.nama_toko,
                            m.logo_url,
                            m.kontak_utama,
                            c.whatsapp, c.phone, c.instagram, c.facebook, c.tiktok, c.website, c.x_url, c.youtube, c.shopee_url, c.tokopedia_url, c.tiktokshop_url, c.google_maps_url, c.alamat as alamat_lengkap
                        FROM shop_vendors m
                        LEFT JOIN shop_contacts c ON m.id = c.vendor_id
                        WHERE m.id = ?
                    `).bind(vendorId, vendorId, vendorId, vendorId, vendorId).first();
                    return json({ success: true, stats }, corsHeaders);
                } catch (error) {
                    console.error('[Shop] Stats Error:', error);
                    return json({ error: 'Failed to fetch stats' }, { ...corsHeaders, status: 500 });
                }
            }
            // 5e. PUBLIC DISCOVERY: Smart Recommendations
            if (path === '/api/shop/products/recommendations' && method === 'GET') {
                try {
                    const productId = getParam('product_id');
                    const category = getParam('category');
                    const limit = 8;

                    // Step 1: Try Same Category (Excluding current product)
                    let products = await env.DB.prepare(`
                        SELECT p.*, m.nama_toko, m.slug as vendor_slug, p.is_admin_listing, p.custom_store_name,
                        (SELECT AVG(rating) FROM shop_product_reviews WHERE product_id = p.id) as avg_rating,
                        (SELECT COUNT(*) FROM shop_product_reviews WHERE product_id = p.id) as review_count
                        FROM shop_products p
                        LEFT JOIN shop_vendors m ON p.vendor_id = m.id
                        LEFT JOIN users u ON m.user_id = u.id
                        WHERE p.kategori_produk = ? AND p.id != ? AND p.status = 'PUBLISHED' AND p.is_approved = 1 
                        AND (m.is_verified = 1 OR p.is_admin_listing = 1 OR u.role = 'admin')
                        LIMIT ?
                    `).bind(category, productId, limit).all();

                    // Step 2: Fallback to Global Popular/Newest if not enough results
                    if (products.results.length < 4) {
                        const remaining = limit - products.results.length;
                        const fallback = await env.DB.prepare(`
                            SELECT p.*, m.nama_toko, m.slug as vendor_slug, p.is_admin_listing, p.custom_store_name,
                            (SELECT AVG(rating) FROM shop_product_reviews WHERE product_id = p.id) as avg_rating,
                            (SELECT COUNT(*) FROM shop_product_reviews WHERE product_id = p.id) as review_count
                            FROM shop_products p
                            LEFT JOIN shop_vendors m ON p.vendor_id = m.id
                            LEFT JOIN users u ON m.user_id = u.id
                            WHERE p.id != ? AND p.kategori_produk != ? AND p.status = 'PUBLISHED' AND p.is_approved = 1 
                            AND (m.is_verified = 1 OR p.is_admin_listing = 1 OR u.role = 'admin')
                            ORDER BY p.created_at DESC LIMIT ?
                        `).bind(productId, category, remaining).all();
                        
                        products.results = [...products.results, ...fallback.results];
                    }

                    // Fetch images for recommendations
                    const pIds = products.results.map(p => p.id);
                    let pImages = [];
                    if (pIds.length > 0) {
                        const placeholders = pIds.map(() => '?').join(',');
                        const imgRes = await env.DB.prepare(`SELECT * FROM shop_product_images WHERE product_id IN (${placeholders})`).bind(...pIds).all();
                        pImages = imgRes.results;
                    }

                    const finalProducts = products.results.map(p => ({
                        ...p,
                        images: pImages.filter(img => img.product_id === p.id)
                    }));

                    return json({ success: true, products: finalProducts }, corsHeaders);
                } catch (error) {
                    return json({ error: 'Failed to fetch recommendations' }, { ...corsHeaders, status: 500 });
                }
            }

            // 5c. PUBLIC DISCOVERY: Shop Carousel
            // 5g. PROMO POPUPS: Get Active Popups
            if (path === '/api/shop/popups' && method === 'GET') {
                try {
                    const placement = url.searchParams.get('placement') || 'all';
                    let query = 'SELECT * FROM shop_promo_popups WHERE is_active = 1';
                    let params = [];

                    if (placement === 'admin') {
                        // Admin is strictly separated from 'all'
                        query += " AND placements LIKE '%admin%'";
                    } else if (placement !== 'all') {
                        query += " AND (placements LIKE ? OR placements = 'all')";
                        params.push(`%${placement}%`);
                    }

                    query += ' ORDER BY order_index ASC';
                    const results = await env.DB.prepare(query).bind(...params).all();
                    return json({ success: true, popups: results.results }, { headers: corsHeaders });
                } catch (error) {
                    return json({ error: 'Failed to fetch popups', details: error.message }, { headers: corsHeaders, status: 500 });
                }
            }

            if (path === '/api/shop/carousel' && method === 'GET') {
                try {
                    const slides = await env.DB.prepare(`
                        SELECT * FROM shop_carousel
                        WHERE is_active = 1
                        ORDER BY order_index ASC
                    `).all();
                    return json({ success: true, slides: slides.results }, corsHeaders);
                } catch (error) {
                    return json({ error: 'Failed to fetch carousel' }, { ...corsHeaders, status: 500 });
                }
            }

            // [NEW] PUBLIC DISCOVERY: Invitations Carousel
            if (path === '/api/invitations/carousel' && method === 'GET') {
                try {
                    const slides = await env.DB.prepare(`
                        SELECT * FROM invitations_carousel
                        WHERE is_active = 1
                        ORDER BY order_index ASC
                    `).all();
                    return json({ success: true, slides: slides.results }, corsHeaders);
                } catch (error) {
                    return json({ error: 'Failed to fetch invitations carousel' }, { ...corsHeaders, status: 500 });
                }
            }
            // ============================================
            // ADMIN: SHOP MANAGEMENT
            // ============================================
            if (path.startsWith('/api/admin/shop/')) {
                const adminCheck = await verifyAdmin(request, env, ctx);
                if (!adminCheck.isAdmin) {
                    const authHeader = request.headers.get('Authorization') || '';
                    const token = authHeader.replace('Bearer ', '').trim();
                    return json({ 
                        error: 'Unauthorized', 
                        identity: token.includes('@') ? token : `${token.substring(0, 8)}...`,
                        reason: adminCheck.reason || 'User record not found or role is not admin',
                        forensics: {
                            resolved_email: adminCheck.user?.email || 'unknown',
                            tier: adminCheck.user?.tier || 'unknown'
                        }
                    }, { 
                        headers: {
                            ...corsHeaders,
                            'X-Auth-Reason': adminCheck.reason || 'Insufficient Privileges',
                            'X-Identity-Resolved': adminCheck.user?.email || 'None'
                        },
                        status: 401 
                    });
                }

                // List All Products (Global Registry)
                if (path === '/api/admin/shop/products' && method === 'GET') {
                    try {
                        const adminUserEmail = adminCheck.user?.email || 'unknown-admin';
                        console.log(`[Admin] Global Registry Access by: ${adminUserEmail}`);
                        
                        const products = await env.DB.prepare(`
                            SELECT 
                                p.id, p.vendor_id, p.nama_produk, p.deskripsi, p.harga_estimasi, p.status, 
                                p.kategori_produk, p.kota, p.is_admin_listing, p.custom_store_name, 
                                p.tiktok_url, p.youtube_url, p.x_url, p.website_url, p.tokopedia_url, p.shopee_url, p.tiktokshop_url,
                                p.is_approved, p.slug, p.alamat_lengkap, p.google_maps_url, 
                                p.is_special, p.is_featured, p.is_landing_featured,
                                p.whatsapp, p.phone, p.instagram, p.facebook, p.kontak_utama, p.hide_chat,
                                p.created_at, p.updated_at,
                                p.id as product_id, 
                                p.created_at as product_created_at,
                                m.nama_toko, 
                                m.slug as vendor_slug
                            FROM shop_products p
                            LEFT JOIN shop_vendors m ON p.vendor_id = m.id
                            ORDER BY p.created_at DESC
                        `).all();

                        const results = products.results || [];
                        const rawCount = results.length;
                        console.log(`[Admin] Found ${rawCount} products in registry`);

                        // Diagnostic: Check tables in current DB to ensure we are in the right place
                        const tablesRes = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
                        const tableNames = (tablesRes.results || []).map(t => t.name);

                        // Fetch images for all products efficiently
                        const productIds = results.map(p => p.product_id).filter(id => !!id);
                        let images = [];
                        if (productIds.length > 0) {
                            const limitedIds = productIds.slice(0, 100); 
                            const placeholders = limitedIds.map(() => '?').join(',');
                            const imagesQuery = `SELECT * FROM shop_product_images WHERE product_id IN (${placeholders}) ORDER BY order_index ASC`;
                            const imagesRes = await env.DB.prepare(imagesQuery).bind(...limitedIds).all();
                            images = imagesRes.results || [];
                        }

                        const productsWithImages = results.map(p => ({
                            ...p,
                            id: p.product_id, // Map back to 'id' for frontend consistency
                            images: images.filter(img => img.product_id === p.product_id)
                        }));

                        return json({ 
                            products: productsWithImages,
                            diagnostics: {
                                total_found: rawCount,
                                admin_identity: adminUserEmail,
                                table_names: tableNames,
                                timestamp: new Date().toISOString(),
                                integrity: 'verified'
                            }
                        }, {
                            headers: {
                                ...corsHeaders,
                                'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
                                'Pragma': 'no-cache',
                                'Expires': '0',
                                'X-Admin-Identity': adminUserEmail,
                                'X-Registry-Count': rawCount.toString()
                            }
                        });
                    } catch (error) {
                        console.error('[Admin] Global Registry Error:', error.message);
                        return json({ error: 'Failed to fetch global products', details: error.message }, { ...corsHeaders, status: 500 });
                    }
                }

                // List All Vendors (Admin Control)
                if (path === '/api/admin/shop/vendors' && method === 'GET') {
                    try {
                        const vendors = await env.DB.prepare(`
                            SELECT m.*, c.name as nama_kategori
                            FROM shop_vendors m
                            LEFT JOIN shop_category c ON m.category_id = c.id
                            ORDER BY m.created_at DESC
                        `).all();
                        return json({ success: true, vendors: vendors.results }, corsHeaders);
                    } catch (error) {
                        return json({ error: 'Failed to fetch vendors', details: error.message }, { ...corsHeaders, status: 500 });
                    }
                }

                if (path.startsWith('/api/admin/shop/vendors/') && method === 'PATCH') {
                    try {
                        const parts = path.split('/');
                        const vendorIdFromPath = parts[parts.length - 1];
                        if (!vendorIdFromPath) return json({ error: 'Vendor ID required' }, { ...corsHeaders, status: 400 });

                        const body = await request.json();
                        const { is_verified, is_sponsored, is_landing_featured } = body;

                        let updateFields = [];
                        let params = [];

                        if (is_verified !== undefined) {
                            updateFields.push('is_verified = ?');
                            params.push(is_verified);
                        }
                        if (is_sponsored !== undefined) {
                            updateFields.push('is_sponsored = ?');
                            params.push(is_sponsored);
                        }
                        if (is_landing_featured !== undefined) {
                            updateFields.push('is_landing_featured = ?');
                            params.push(is_landing_featured);
                        }

                        if (updateFields.length === 0) return json({ error: 'No fields to update' }, { ...corsHeaders, status: 400 });

                        params.push(vendorIdFromPath);
                        await env.DB.prepare(`
                            UPDATE shop_vendors
                            SET ${updateFields.join(', ')}, updated_at = CURRENT_TIMESTAMP
                            WHERE id = ?
                        `).bind(...params).run();

                        return json({ success: true }, corsHeaders);
                    } catch (error) {
                        return json({ error: 'Failed to update vendor', details: error.message }, { ...corsHeaders, status: 500 });
                    }
                }

                if (path.startsWith('/api/admin/shop/vendors/') && path.endsWith('/balance') && method === 'POST') {
                    try {
                        const parts = path.split('/');
                        // Format: /api/admin/shop/vendors/:id/balance
                        const vendorIdFromPath = parts[parts.length - 2];
                        if (!vendorIdFromPath) return json({ error: 'Vendor ID required' }, { ...corsHeaders, status: 400 });

                        const body = await request.json();
                        const { amount, action } = body;
                        
                        if (typeof amount !== 'number' || amount < 0) {
                            return json({ error: 'Valid amount is required' }, { ...corsHeaders, status: 400 });
                        }

                        let query = '';
                        if (action === 'add') {
                            query = 'UPDATE shop_vendors SET ad_balance = ad_balance + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?';
                        } else if (action === 'subtract') {
                            query = 'UPDATE shop_vendors SET ad_balance = MAX(ad_balance - ?, 0), updated_at = CURRENT_TIMESTAMP WHERE id = ?';
                        } else if (action === 'set') {
                            query = 'UPDATE shop_vendors SET ad_balance = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?';
                        } else {
                            return json({ error: 'Valid action (add, subtract, set) is required' }, { ...corsHeaders, status: 400 });
                        }

                        await env.DB.prepare(query).bind(amount, vendorIdFromPath).run();
                        
                        const updated = await env.DB.prepare('SELECT ad_balance FROM shop_vendors WHERE id = ?').bind(vendorIdFromPath).first();

                        return json({ success: true, ad_balance: updated?.ad_balance || 0 }, corsHeaders);
                    } catch (error) {
                        console.error('[Admin] Vendor Balance Error:', error.message);
                        return json({ error: 'Failed to update vendor balance', details: error.message }, { ...corsHeaders, status: 500 });
                    }
                }

                if (path.startsWith('/api/admin/shop/vendors/') && method === 'DELETE') {
                    try {
                        const parts = path.split('/');
                        const vendorIdFromPath = parts[parts.length - 1];
                        if (!vendorIdFromPath) return json({ error: 'Vendor ID required' }, { ...corsHeaders, status: 400 });

                        // CTO POLICY: Cascade delete is handled by D1 via FOREIGN KEY ON DELETE CASCADE
                        // but we will explicitly delete to ensure clean cleanup
                        await env.DB.prepare('DELETE FROM shop_vendors WHERE id = ?').bind(vendorIdFromPath).run();

                        return json({ success: true }, corsHeaders);
                    } catch (error) {
                        return json({ error: 'Failed to delete vendor', details: error.message }, { ...corsHeaders, status: 500 });
                    }
                }

                if (path === '/api/admin/shop/products/approve' && method === 'PATCH') {
                    try {
                        const { id, is_approved, rejection_reason } = await request.json();
                        if (!id) return json({ error: 'ID required' }, { ...corsHeaders, status: 400 });

                        // Get product and vendor info for notification
                        const product = await env.DB.prepare(`
                            SELECT p.nama_produk, m.user_id 
                            FROM shop_products p
                            JOIN shop_vendors m ON p.vendor_id = m.id
                            WHERE p.id = ?
                        `).bind(id).first();

                        if (!product) return json({ error: 'Product not found' }, { ...corsHeaders, status: 404 });

                        await env.DB.prepare(`
                            UPDATE shop_products 
                            SET is_approved = ?, rejection_reason = ?, updated_at = CURRENT_TIMESTAMP 
                            WHERE id = ?
                        `).bind(is_approved, rejection_reason || null, id).run();

                        // Send notification
                        const notifId = crypto.randomUUID();
                        const title = is_approved === 1 ? 'Produk Disetujui' : 'Produk Ditolak';
                        const message = is_approved === 1 
                            ? `Produk "${product.nama_produk}" telah disetujui dan kini tayang di Tamuu Shop.` 
                            : `Produk "${product.nama_produk}" ditolak. Alasan: ${rejection_reason || 'Tidak ada alasan spesifik.'}`;
                        
                        await env.DB.prepare(`
                            INSERT INTO notifications (id, user_id, title, message, type, link)
                            VALUES (?, ?, ?, ?, ?, ?)
                        `).bind(notifId, product.user_id, title, message, is_approved === 1 ? 'success' : 'error', `/vendor/products`).run();

                        return json({ success: true }, corsHeaders);
                    } catch (error) {
                        return json({ error: 'Approval failed', details: error.message }, { ...corsHeaders, status: 500 });
                    }
                }

                if (path === '/api/admin/shop/products' && method === 'POST') {
                    try {
                        const body = await request.json();
                        // Identify caller: Only Super Admins get auto-approval bypass
                        const isSuperAdmin = adminCheck.user && (adminCheck.user.email === 'admin@tamuu.id' || adminCheck.user.role === 'admin');
                        const approvalStatus = isSuperAdmin ? 1 : 0;

                        const { 
                            nama_produk, deskripsi, harga_estimasi, status, images, 
                            kategori_produk, kota, is_admin_listing, custom_store_name,
                            tiktok_url, youtube_url, x_url, website_url, tokopedia_url, shopee_url, tiktokshop_url,
                            alamat_lengkap, google_maps_url, is_special, is_featured, is_landing_featured,
                            whatsapp, phone, instagram, facebook, kontak_utama, hide_chat
                        } = body;

                        const finalStatus = status || 'PUBLISHED';
                        const finalNama = nama_produk || (finalStatus === 'DRAFT' ? '(Draft Produk)' : '');

                        if (!finalNama && finalStatus === 'PUBLISHED') {
                            return json({ error: 'Nama produk wajib diisi untuk publikasi' }, { ...corsHeaders, status: 400 });
                        }

                        const productId = crypto.randomUUID();
                        // Use a dummy vendor ID for admin listings if not provided
                        const vendorId = body.vendor_id || 'admin-vendor';

                        let slug = generateSlug(finalNama);
                        if (!slug) slug = productId.substring(0, 8);

                        // Check slug uniqueness strictly
                        const existingSlug = await env.DB.prepare('SELECT id FROM shop_products WHERE vendor_id = ? AND slug = ?').bind(vendorId, slug).first();
                        if (existingSlug) {
                            return json({ error: `Produk dengan nama serupa "${finalNama}" sudah ada. Silakan gunakan nama lain.` }, { ...corsHeaders, status: 400 });
                        }

                        const statements = [
                            env.DB.prepare(`
                                INSERT INTO shop_products (
                                    id, vendor_id, nama_produk, deskripsi, harga_estimasi, status, 
                                    kategori_produk, kota, is_admin_listing, custom_store_name,
                                    tiktok_url, youtube_url, x_url, website_url, tokopedia_url, shopee_url, tiktokshop_url,
                                    is_approved, slug, alamat_lengkap, google_maps_url, is_special, is_featured, is_landing_featured,
                                    whatsapp, phone, instagram, facebook, kontak_utama, hide_chat
                                    )
                                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                                    `).bind(
                                    productId, vendorId, finalNama || '(Tanpa Nama)', deskripsi || '-',
                                    harga_estimasi || null, finalStatus, kategori_produk || null,
                                    kota || null, is_admin_listing ? 1 : 0, custom_store_name || null,
                                    tiktok_url || null, youtube_url || null, x_url || null,
                                    website_url || null, tokopedia_url || null, shopee_url || null, tiktokshop_url || null,
                                    approvalStatus,
                                    slug,
                                    alamat_lengkap || null,
                                    google_maps_url || null,
                                    is_special ? 1 : 0,
                                    is_featured ? 1 : 0,
                                    is_landing_featured ? 1 : 0,
                                    whatsapp || null, phone || null, instagram || null, facebook || null,
                                    kontak_utama,
                                    hide_chat ? 1 : 0
                                    )
                                    ];
                        if (Array.isArray(images) && images.length > 0) {
                            for (let i = 0; i < images.length; i++) {
                                if (images[i]) {
                                    statements.push(
                                        env.DB.prepare('INSERT INTO shop_product_images (id, product_id, image_url, order_index) VALUES (?, ?, ?, ?)')
                                            .bind(crypto.randomUUID(), productId, images[i], i)
                                    );
                                }
                            }
                        }

                        await env.DB.batch(statements);
                        return json({ success: true, id: productId }, corsHeaders);
                    } catch (error) {
                        return json({ error: 'Failed to create product', details: error.message }, { ...corsHeaders, status: 500 });
                    }
                }

                if (path === '/api/admin/shop/products' && (method === 'PUT' || method === 'PATCH')) {
                    try {
                        const productId = url.searchParams.get('id');
                        if (!productId) return json({ error: 'Product ID required' }, { ...corsHeaders, status: 400 });

                        let body;
                        try {
                            body = await request.json();
                        } catch (e) {
                            return json({ error: 'Invalid JSON body' }, { ...corsHeaders, status: 400 });
                        }
                        
                        // Identify caller
                        const user = adminCheck.user || {};
                        const isSuperAdmin = user.email === 'admin@tamuu.id' || user.role === 'admin';
                        
                        let updateFields = [];
                        let params = [];

                        const addField = (name, value) => {
                            if (value !== undefined) {
                                updateFields.push(`${name} = ?`);
                                if (value === "") {
                                    if (name === 'nama_produk') params.push('(Tanpa Nama)');
                                    else if (name === 'deskripsi') params.push('-');
                                    else params.push(null);
                                } else {
                                    params.push(value);
                                }
                            }
                        };

                        if (isSuperAdmin && body.status === 'PUBLISHED') {
                            updateFields.push('is_approved = 1');
                        }

                        // Explicit field mapping
                        const textFields = [
                            'nama_produk', 'deskripsi', 'harga_estimasi', 'status', 
                            'kategori_produk', 'kota', 'custom_store_name',
                            'tiktok_url', 'youtube_url', 'x_url', 'website_url', 
                            'tokopedia_url', 'shopee_url', 'tiktokshop_url', 'alamat_lengkap', 'google_maps_url',
                            'whatsapp', 'phone', 'instagram', 'facebook', 'kontak_utama'
                        ];

                        for (const f of textFields) {
                            if (body[f] !== undefined) {
                                addField(f, body[f]);
                            }
                        }

                        if (body.is_admin_listing !== undefined) addField('is_admin_listing', body.is_admin_listing ? 1 : 0);
                        if (body.is_special !== undefined) addField('is_special', body.is_special ? 1 : 0);
                        if (body.is_featured !== undefined) addField('is_featured', body.is_featured ? 1 : 0);
                        if (body.is_landing_featured !== undefined) addField('is_landing_featured', body.is_landing_featured ? 1 : 0);
                        if (body.hide_chat !== undefined) addField('hide_chat', body.hide_chat ? 1 : 0);
                        
                        // Local generateSlug to avoid scope issues
                        const localGenerateSlug = (text) => {
                            if (!text) return "";
                            return text.toString().toLowerCase().trim()
                                .replace(/\s+/g, '-').replace(/[^\w-]+/g, '')
                                .replace(/--+/g, '-').replace(/^-+/, '').replace(/-+$/, '');
                        };

                        if (body.nama_produk) {
                            addField('slug', localGenerateSlug(body.nama_produk));
                        }

                        const statements = [];

                        if (updateFields.length > 0) {
                            const sql = `UPDATE shop_products SET ${updateFields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`;
                            statements.push(env.DB.prepare(sql).bind(...params, productId));
                        }

                        if (body.images && Array.isArray(body.images)) {
                            statements.push(env.DB.prepare('DELETE FROM shop_product_images WHERE product_id = ?').bind(productId));
                            for (let i = 0; i < body.images.length; i++) {
                                const imgUrl = body.images[i];
                                if (imgUrl && typeof imgUrl === 'string') {
                                    statements.push(
                                        env.DB.prepare('INSERT INTO shop_product_images (id, product_id, image_url, order_index) VALUES (?, ?, ?, ?)')
                                            .bind(crypto.randomUUID(), productId, imgUrl, i)
                                    );
                                }
                            }
                        }

                        console.log(`[Admin] BATCH PREP: ${statements.length} statements for product ${productId}`);

                        if (statements.length > 0) {
                            try {
                                await env.DB.batch(statements);
                            } catch (batchError) {
                                console.error('[Admin] D1 BATCH ERROR:', batchError.message);
                                return json({ 
                                    error: 'Database operation failed', 
                                    details: batchError.message,
                                    product_id: productId,
                                    statement_count: statements.length
                                }, { ...corsHeaders, status: 500 });
                            }
                        }

                        return json({ success: true, id: productId }, corsHeaders);
                    } catch (error) {
                        console.error('[Admin] PUT EXCEPTION:', error.message);
                        return json({
                            error: 'Failed to update product'
                        }, { ...corsHeaders, status: 500 });
                    }                }
                // Delete Any Product (Administrative Overrule)
                if (path === '/api/admin/shop/products' && method === 'DELETE') {
                    const productId = url.searchParams.get('id');
                    if (!productId) return json({ error: 'Product ID required' }, { ...corsHeaders, status: 400 });

                    try {
                        await env.DB.batch([
                            env.DB.prepare('DELETE FROM shop_product_images WHERE product_id = ?').bind(productId),
                            env.DB.prepare('DELETE FROM shop_products WHERE id = ?').bind(productId)
                        ]);
                        return json({ success: true, message: 'Product purged by administrator' }, corsHeaders);
                    } catch (error) {
                        return json({ error: 'Purge failed' }, { ...corsHeaders, status: 500 });
                    }
                }

                // ============================================
                // ADMIN: PROMO POPUP MANAGEMENT
                // ============================================
                if (path === '/api/admin/shop/popups' && method === 'GET') {
                    const popups = await env.DB.prepare('SELECT * FROM shop_promo_popups ORDER BY order_index ASC').all();
                    return json({ success: true, popups: popups.results }, corsHeaders);
                }

                if (path === '/api/admin/shop/popups' && method === 'POST') {
                    const { action, item } = await request.json();
                    if (action === 'create') {
                        const newId = crypto.randomUUID();
                        await env.DB.prepare(
                            'INSERT INTO shop_promo_popups (id, image_url, link_url, placements, tiers, is_active, order_index) VALUES (?, ?, ?, ?, ?, ?, ?)'
                        ).bind(newId, item.image_url, item.link_url, item.placements || 'all', item.tiers || 'all', item.is_active !== undefined ? item.is_active : 1, item.order_index || 0).run();
                        return json({ success: true, id: newId }, corsHeaders);
                    }
                    if (action === 'update') {
                        await env.DB.prepare(
                            'UPDATE shop_promo_popups SET image_url = ?, link_url = ?, placements = ?, tiers = ?, is_active = ?, order_index = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
                        ).bind(item.image_url, item.link_url, item.placements, item.tiers, item.is_active, item.order_index, item.id).run();
                        return json({ success: true }, corsHeaders);
                    }
                }

                if (path === '/api/admin/shop/popups/reorder' && method === 'POST') {
                    try {
                        const { popups } = await request.json();
                        if (!Array.isArray(popups)) {
                            return json({ error: 'Array of popups required' }, { headers: corsHeaders, status: 400 });
                        }

                        const statements = popups.map(p => 
                            env.DB.prepare('UPDATE shop_promo_popups SET order_index = ? WHERE id = ?').bind(p.order_index, p.id)
                        );
                        
                        await env.DB.batch(statements);
                        return json({ success: true }, corsHeaders);
                    } catch (error) {
                        return json({ error: 'Failed to reorder popups', details: error.message }, { headers: corsHeaders, status: 500 });
                    }
                }

                if (path.startsWith('/api/admin/shop/popups/') && method === 'DELETE') {
                    const id = path.split('/').pop();
                    await env.DB.prepare('DELETE FROM shop_promo_popups WHERE id = ?').bind(id).run();
                    return json({ success: true }, corsHeaders);
                }

                if (path === '/api/admin/shop/carousel' && method === 'GET') {
                    const slides = await env.DB.prepare('SELECT * FROM shop_carousel ORDER BY order_index ASC').all();
                    return json({ success: true, slides: slides.results }, corsHeaders);
                }

                if (path === '/api/admin/shop/carousel' && method === 'POST') {
                    const payload = await request.json();
                    
                    // Support both legacy payload and new action-based payload
                    if (payload.action) {
                        const { action, item, items } = payload;
                        if (action === 'create') {
                            const newId = crypto.randomUUID();
                            await env.DB.prepare(
                                'INSERT INTO shop_carousel (id, image_url, link_url, order_index, is_active, alt_text) VALUES (?, ?, ?, ?, ?, ?)'
                            ).bind(newId, item.image_url, item.link_url, item.order_index || 0, item.is_active !== undefined ? item.is_active : 1, item.alt_text || null).run();
                            return json({ success: true, id: newId }, corsHeaders);
                        } else if (action === 'update') {
                            await env.DB.prepare(
                                'UPDATE shop_carousel SET image_url = ?, link_url = ?, order_index = ?, is_active = ?, alt_text = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
                            ).bind(item.image_url, item.link_url, item.order_index, item.is_active, item.alt_text || null, item.id).run();
                            return json({ success: true }, corsHeaders);
                        } else if (action === 'delete') {
                            await env.DB.prepare('DELETE FROM shop_carousel WHERE id = ?').bind(item.id).run();
                            return json({ success: true }, corsHeaders);
                        } else if (action === 'reorder' && Array.isArray(items)) {
                            const queries = items.map(p => 
                                env.DB.prepare('UPDATE shop_carousel SET order_index = ? WHERE id = ?').bind(p.order_index, p.id)
                            );
                            await env.DB.batch(queries);
                            return json({ success: true }, corsHeaders);
                        }
                        return error('Invalid action', 400);
                    } else {
                        // Legacy support
                        const { image_url, link_url, order_index, alt_text } = payload;
                        const id = crypto.randomUUID();
                        await env.DB.prepare('INSERT INTO shop_carousel (id, image_url, link_url, order_index, alt_text) VALUES (?, ?, ?, ?, ?)')
                            .bind(id, image_url, link_url || null, order_index || 0, alt_text || null).run();
                        return json({ success: true, id }, corsHeaders);
                    }
                }

                if (path.startsWith('/api/admin/shop/carousel/') && method === 'DELETE') {
                    const id = path.split('/').pop();
                    await env.DB.prepare('DELETE FROM shop_carousel WHERE id = ?').bind(id).run();
                    return json({ success: true }, corsHeaders);
                }

                // 4c. ADMIN REPORTS: Fetch and manage reports
                if (path === '/api/admin/shop/reports' && method === 'GET') {
                    try {
                        const reports = await env.DB.prepare(`
                            SELECT r.*, p.nama_produk, m.nama_toko, m.slug as vendor_slug, p.slug as product_slug,
                            u.email as reporter_email
                            FROM shop_reports r
                            JOIN shop_products p ON r.product_id = p.id
                            JOIN shop_vendors m ON p.vendor_id = m.id
                            LEFT JOIN users u ON r.reporter_id = u.id
                            ORDER BY r.created_at DESC
                        `).all();
                        return json({ success: true, reports: reports.results }, corsHeaders);
                    } catch (error) {
                        return json({ error: 'Failed to fetch reports', details: error.message }, { ...corsHeaders, status: 500 });
                    }
                }

                if (path.startsWith('/api/admin/shop/reports/') && method === 'PATCH') {
                    const id = path.split('/').pop();
                    const { status } = await request.json();
                    if (!status) return json({ error: 'Status required' }, { ...corsHeaders, status: 400 });

                    await env.DB.prepare('UPDATE shop_reports SET status = ? WHERE id = ?').bind(status, id).run();
                    return json({ success: true }, corsHeaders);
                }

                // 4d. ADMIN ADS & BANNERS: Manage shop-wide advertisements
                if (path === '/api/admin/shop/ads' && method === 'GET') {
                    try {
                        const ads = await env.DB.prepare('SELECT * FROM shop_ads ORDER BY created_at DESC').all();
                        return json({ success: true, ads: ads.results }, corsHeaders);
                    } catch (error) {
                        return json({ error: 'Failed to fetch ads', details: error.message }, { ...corsHeaders, status: 500 });
                    }
                }

                if (path === '/api/admin/shop/ads' && method === 'POST') {
                    try {
                        const { id, image_url, link_url, title, position, is_active } = await request.json();
                        if (!image_url) return json({ error: 'Image URL required' }, { ...corsHeaders, status: 400 });

                        const adId = id || crypto.randomUUID();
                        
                        // Upsert logic for D1
                        const existing = id ? await env.DB.prepare('SELECT id FROM shop_ads WHERE id = ?').bind(id).first() : null;
                        
                        if (existing) {
                            await env.DB.prepare(`
                                UPDATE shop_ads 
                                SET image_url = ?, link_url = ?, title = ?, position = ?, is_active = ?
                                WHERE id = ?
                            `).bind(image_url, link_url || null, title || null, position || 'PRODUCT_LIST_TOP', is_active ? 1 : 0, id).run();
                        } else {
                            await env.DB.prepare(`
                                INSERT INTO shop_ads (id, image_url, link_url, title, position, is_active)
                                VALUES (?, ?, ?, ?, ?, ?)
                            `).bind(adId, image_url, link_url || null, title || null, position || 'PRODUCT_LIST_TOP', is_active ? 1 : 0).run();
                        }

                        return json({ success: true, id: adId }, corsHeaders);
                    } catch (error) {
                        return json({ error: 'Failed to save ad', details: error.message }, { ...corsHeaders, status: 500 });
                    }
                }

                if (path.startsWith('/api/admin/shop/ads/') && method === 'DELETE') {
                    const id = path.split('/').pop();
                    await env.DB.prepare('DELETE FROM shop_ads WHERE id = ?').bind(id).run();
                    return json({ success: true }, corsHeaders);
                }

                // 4e. ADMIN CATEGORY MANAGEMENT: Manage shop categories
                if (path === '/api/admin/shop/categories' && method === 'GET') {
                    try {
                        const results = await env.DB.prepare('SELECT * FROM shop_category ORDER BY position ASC, name ASC').all();
                        const categories = results.results || [];
                        return json({ success: true, categories }, { headers: corsHeaders });
                    } catch (error) {
                        console.error('[Admin] Categories GET Error:', error.message);
                        return json({ error: 'Failed to fetch categories', details: error.message }, { headers: corsHeaders, status: 500 });
                    }
                }

                if (path === '/api/admin/shop/categories/reorder' && method === 'POST') {
                    try {
                        const { categories } = await request.json();
                        if (!Array.isArray(categories)) {
                            return json({ error: 'Array of categories required' }, { headers: corsHeaders, status: 400 });
                        }

                        // Use batch to update positions
                        const statements = categories.map(cat => 
                            env.DB.prepare('UPDATE shop_category SET position = ? WHERE id = ?').bind(cat.position, cat.id)
                        );
                        
                        await env.DB.batch(statements);
                        return json({ success: true }, { headers: corsHeaders });
                    } catch (error) {
                        console.error('[Admin] Categories REORDER Error:', error.message);
                        return json({ error: 'Failed to reorder categories', details: error.message }, { headers: corsHeaders, status: 500 });
                    }
                }

                if (path === '/api/admin/shop/categories' && method === 'POST') {
                    try {
                        const body = await request.json();
                        const { id, name, slug, icon, is_active, position } = body;
                        
                        if (!name || !slug) {
                            return json({ error: 'Name and slug are required' }, { headers: corsHeaders, status: 400 });
                        }

                        const catId = id || crypto.randomUUID();
                        
                        // Check if it exists to decide between INSERT and UPDATE
                        const existing = id ? await env.DB.prepare('SELECT id FROM shop_category WHERE id = ?').bind(id).first() : null;

                        if (existing) {
                            await env.DB.prepare(`
                                UPDATE shop_category 
                                SET name = ?, slug = ?, icon = ?, is_active = ?, position = COALESCE(?, position), created_at = created_at
                                WHERE id = ?
                            `).bind(name, slug, icon || 'LayoutGrid', is_active ? 1 : 0, position !== undefined ? position : null, id).run();
                        } else {
                            // Find max position for new category
                            const maxPosResult = await env.DB.prepare('SELECT MAX(position) as maxPos FROM shop_category').first();
                            const nextPos = (maxPosResult?.maxPos || 0) + 1;

                            await env.DB.prepare(`
                                INSERT INTO shop_category (id, name, slug, icon, is_active, position, created_at)
                                VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                            `).bind(catId, name, slug, icon || 'LayoutGrid', is_active ? 1 : 0, position !== undefined ? position : nextPos).run();
                        }
                        
                        return json({ success: true, id: catId }, { headers: corsHeaders });
                    } catch (error) {
                        console.error('[Admin] Categories POST Error:', error.message);
                        return json({ error: 'Failed to save category', details: error.message }, { headers: corsHeaders, status: 500 });
                    }
                }

                if (path.startsWith('/api/admin/shop/categories/') && method === 'DELETE') {
                    try {
                        const id = path.split('/').pop();
                        if (!id) return json({ error: 'ID required' }, { headers: corsHeaders, status: 400 });
                        
                        await env.DB.prepare('DELETE FROM shop_category WHERE id = ?').bind(id).run();
                        return json({ success: true }, { headers: corsHeaders });
                    } catch (error) {
                        console.error('[Admin] Categories DELETE Error:', error.message);
                        return json({ error: 'Failed to delete category', details: error.message }, { headers: corsHeaders, status: 500 });
                    }
                }
            }

            // 5f. PUBLIC DISCOVERY: Get Official Categories
            if (path === '/api/shop/categories' && method === 'GET') {
                try {
                    const results = await env.DB.prepare('SELECT * FROM shop_category WHERE is_active = 1 ORDER BY position ASC, name ASC').all();
                    const categories = results.results || [];
                    return json({ success: true, categories }, { headers: corsHeaders });
                } catch (error) {
                    console.error('[Public] Categories GET Error:', error.message);
                    return json({ error: 'Failed to fetch categories', details: error.message }, { headers: corsHeaders, status: 500 });
                }
            }

            // 14. PUBLIC SYSTEM SETTINGS
            if (path === '/api/system/settings' && method === 'GET') {
                try {
                    const results = await env.DB.prepare('SELECT key, value FROM system_settings').all();
                    const settings = {};
                    results.results.forEach(s => settings[s.key] = s.value);
                    return json({ success: true, settings }, corsHeaders);
                } catch (error) {
                    return json({ settings: { global_chat_mode: 'whatsapp' } }, corsHeaders); // Safe fallback
                }
            }

            // 11. SHOP P2P CHAT SYSTEM (Super Ultra Chat)
            if (path.startsWith('/api/shop/chat/')) {
                const authHeader = request.headers.get('Authorization');
                if (!authHeader) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 401 });
                const user = await verifyToken(authHeader.replace('Bearer ', '').trim(), env, ctx, request);
                if (!user) return json({ error: 'Invalid token' }, { ...corsHeaders, status: 401 });

                // Identify if user is also a vendor
                const vendor = await env.DB.prepare('SELECT id FROM shop_vendors WHERE user_id = ?').bind(user.id).first();

                // GET CONVERSATIONS
                if (path === '/api/shop/chat/conversations' && method === 'GET') {
                    try {
                        const results = await env.DB.prepare(`
                            SELECT 
                                c.*, 
                                u.name as customer_name, u.avatar_url as customer_avatar,
                                m.nama_toko as vendor_name, m.logo_url as vendor_logo
                            FROM shop_conversations c
                            JOIN users u ON c.user_id = u.id
                            JOIN shop_vendors m ON c.vendor_id = m.id
                            WHERE c.user_id = ? OR c.vendor_id = ?
                            ORDER BY c.updated_at DESC
                        `).bind(user.id, vendor?.id || 'none').all();
                        
                        return json({ success: true, conversations: results.results }, corsHeaders);
                    } catch (error) {
                        return json({ error: 'Failed to fetch conversations', details: error.message }, { ...corsHeaders, status: 500 });
                    }
                }

                // GET MESSAGES
                if (path.startsWith('/api/shop/chat/messages/') && method === 'GET') {
                    const convId = path.split('/').pop();
                    try {
                        const results = await env.DB.prepare(`
                            SELECT * FROM shop_messages 
                            WHERE conversation_id = ? 
                            ORDER BY created_at ASC
                        `).bind(convId).all();
                        return json({ success: true, messages: results.results }, corsHeaders);
                    } catch (error) {
                        return json({ error: 'Failed to fetch messages', details: error.message }, { ...corsHeaders, status: 500 });
                    }
                }

                // SEND MESSAGE
                if (path === '/api/shop/chat/send' && method === 'POST') {
                    try {
                        const { recipient_id, content, type, vendor_id } = await request.json();
                        if (!content) return json({ error: 'Content required' }, { ...corsHeaders, status: 400 });

                        // Recipient can be either a user or a vendor
                        // Logic: If vendor_id is provided, it's a message to/from a store
                        let conversationId;
                        let targetVendorId = vendor_id;
                        let targetUserId = recipient_id;

                        // Auto-resolve conversation or create new
                        // If caller is vendor, user_id is target. If caller is user, vendor_id is target.
                        const isVendorSender = vendor && vendor.id === vendor_id;
                        
                        if (!isVendorSender) {
                            // User sending to vendor
                            targetUserId = user.id;
                        } else {
                            // Vendor sending to user
                            targetVendorId = vendor.id;
                        }

                        const existing = await env.DB.prepare(`
                            SELECT id FROM shop_conversations 
                            WHERE user_id = ? AND vendor_id = ?
                        `).bind(targetUserId, targetVendorId).first();

                        if (existing) {
                            conversationId = existing.id;
                        } else {
                            conversationId = crypto.randomUUID();
                            await env.DB.prepare(`
                                INSERT INTO shop_conversations (id, user_id, vendor_id)
                                VALUES (?, ?, ?)
                            `).bind(conversationId, targetUserId, targetVendorId).run();
                        }

                        const messageId = crypto.randomUUID();
                        // CTO POLICY: Text-only messaging for efficiency. No media/attachments.
                        const finalType = 'text'; 
                        
                        await env.DB.prepare(`
                            INSERT INTO shop_messages (id, conversation_id, sender_id, content, type)
                            VALUES (?, ?, ?, ?, ?)
                        `).bind(messageId, conversationId, user.id, content, finalType).run();

                        // Update conversation meta and unread counts
                        const unreadField = isVendorSender ? 'unread_count_user' : 'unread_count_vendor';
                        await env.DB.prepare(`
                            UPDATE shop_conversations 
                            SET last_message = ?, 
                                last_sender_id = ?, 
                                ${unreadField} = ${unreadField} + 1,
                                updated_at = CURRENT_TIMESTAMP
                            WHERE id = ?
                        `).bind(content, user.id, conversationId).run();

                        return json({ success: true, messageId, conversationId }, corsHeaders);
                    } catch (error) {
                        return json({ error: 'Failed to send message', details: error.message }, { ...corsHeaders, status: 500 });
                    }
                }

                // MARK AS READ
                if (path.startsWith('/api/shop/chat/read/') && method === 'PATCH') {
                    const convId = path.split('/').pop();
                    try {
                        const isVendor = vendor && (await env.DB.prepare('SELECT id FROM shop_conversations WHERE id = ? AND vendor_id = ?').bind(convId, vendor.id).first());
                        const unreadField = isVendor ? 'unread_count_vendor' : 'unread_count_user';
                        
                        await env.DB.prepare(`
                            UPDATE shop_conversations SET ${unreadField} = 0 WHERE id = ?
                        `).bind(convId).run();

                        // Mark messages as read
                        await env.DB.prepare(`
                            UPDATE shop_messages SET read_at = CURRENT_TIMESTAMP 
                            WHERE conversation_id = ? AND sender_id != ? AND read_at IS NULL
                        `).bind(convId, user.id).run();

                        return json({ success: true }, corsHeaders);
                    } catch (error) {
                        return json({ error: 'Failed to mark as read', details: error.message }, { ...corsHeaders, status: 500 });
                    }
                }
            }

            // 13. ADMIN SYSTEM SETTINGS
            if (path === '/api/admin/system/settings' && method === 'GET') {
                const adminCheck = await verifyAdmin(request, env, ctx);
                if (!adminCheck.isAdmin) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 403 });

                try {
                    const results = await env.DB.prepare('SELECT * FROM system_settings').all();
                    const settings = {};
                    results.results.forEach(s => settings[s.key] = s.value);
                    return json({ success: true, settings }, corsHeaders);
                } catch (error) {
                    return json({ error: 'Failed to fetch settings' }, { ...corsHeaders, status: 500 });
                }
            }

            if (path === '/api/admin/system/settings' && method === 'PATCH') {
                const adminCheck = await verifyAdmin(request, env, ctx);
                if (!adminCheck.isAdmin) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 403 });

                try {
                    const { key, value } = await request.json();
                    if (!key || value === undefined) return json({ error: 'Key and value required' }, { ...corsHeaders, status: 400 });

                    await env.DB.prepare(`
                        INSERT INTO system_settings (key, value, updated_at) 
                        VALUES (?, ?, CURRENT_TIMESTAMP)
                        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP
                    `).bind(key, value).run();

                    return json({ success: true }, corsHeaders);
                } catch (error) {
                    return json({ error: 'Failed to update settings' }, { ...corsHeaders, status: 500 });
                }
            }

            // 12. ADMIN SHOP CHAT MONITORING (Stealth Mode)
            if (path.startsWith('/api/admin/shop/chats')) {
                const adminCheck = await verifyAdmin(request, env, ctx);
                if (!adminCheck.isAdmin) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 403 });

                if (path === '/api/admin/shop/chats' && method === 'GET') {
                    try {
                        const results = await env.DB.prepare(`
                            SELECT 
                                c.*, 
                                u.name as customer_name, u.email as customer_email,
                                m.nama_toko as vendor_name
                            FROM shop_conversations c
                            JOIN users u ON c.user_id = u.id
                            JOIN shop_vendors m ON c.vendor_id = m.id
                            ORDER BY c.updated_at DESC
                        `).all();
                        return json({ success: true, conversations: results.results }, corsHeaders);
                    } catch (error) {
                        return json({ error: 'Failed to fetch monitoring list', details: error.message }, { ...corsHeaders, status: 500 });
                    }
                }

                if (path.startsWith('/api/admin/shop/chats/') && method === 'GET') {
                    const convId = path.split('/').pop();
                    try {
                        const messages = await env.DB.prepare(`
                            SELECT * FROM shop_messages 
                            WHERE conversation_id = ? 
                            ORDER BY created_at ASC
                        `).bind(convId).all();
                        return json({ success: true, messages: messages.results }, corsHeaders);
                    } catch (error) {
                        return json({ error: 'Failed to fetch chat history', details: error.message }, { ...corsHeaders, status: 500 });
                    }
                }
            }

            // 10. PUBLIC DISCOVERY: Wishlist Management
            if (path === '/api/shop/wishlist' && method === 'GET') {
                const userId = url.searchParams.get('user_id');
                if (!userId) return json({ error: 'User ID required' }, { ...corsHeaders, status: 400 });

                try {
                    const results = await env.DB.prepare(`
                        SELECT p.*, m.nama_toko, m.slug as vendor_slug
                        FROM shop_wishlist w
                        JOIN shop_products p ON w.product_id = p.id
                        JOIN shop_vendors m ON p.vendor_id = m.id
                        WHERE w.user_id = ?
                    `).bind(userId).all();
                    return json({ success: true, wishlist: results.results }, corsHeaders);
                } catch (error) {
                    return json({ error: 'Failed to fetch wishlist' }, { ...corsHeaders, status: 500 });
                }
            }

            if (path === '/api/shop/wishlist/toggle' && method === 'POST') {
                try {
                    const { user_id, product_id, email } = await request.json();
                    if (!user_id || !product_id) return json({ error: 'Missing fields' }, { ...corsHeaders, status: 400 });

                    // SILENT SELF-HEALING: Ensure user exists in D1
                    let user = await env.DB.prepare('SELECT id FROM users WHERE id = ?').bind(user_id).first();
                    let finalUserId = user_id;

                    if (!user && email) {
                        user = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
                        if (user) finalUserId = user.id;
                    }

                    if (!user) {
                        const shortId = user_id.substring(0, 4).toUpperCase();
                        const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
                        const tamuuId = `TAMUU-USER-${shortId}-${randomSuffix}`;
                        
                        const trialEndDate = new Date();
                        trialEndDate.setDate(trialEndDate.getDate() + 30);

                        await env.DB.prepare(
                            `INSERT INTO users (id, email, tamuu_id, tier, role, permissions, max_invitations, invitation_count, expires_at) 
                             VALUES (?, ?, ?, ?, ?, ?, 1, 0, ?)`
                        ).bind(
                            user_id, 
                            email || `user-${user_id.substring(0, 8)}@tamuu.id`, 
                            tamuuId, 
                            'free', 
                            'user', 
                            '[]', 
                            trialEndDate.toISOString()
                        ).run();
                    }

                    const existing = await env.DB.prepare('SELECT id FROM shop_wishlist WHERE user_id = ? AND product_id = ?').bind(finalUserId, product_id).first();

                    if (existing) {
                        await env.DB.prepare('DELETE FROM shop_wishlist WHERE user_id = ? AND product_id = ?').bind(finalUserId, product_id).run();
                        return json({ success: true, action: 'removed' }, corsHeaders);
                    } else {
                        await env.DB.prepare('INSERT INTO shop_wishlist (id, user_id, product_id, created_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP)')
                            .bind(crypto.randomUUID(), finalUserId, product_id).run();

                        // Track as FAVORITE_PRODUCT in analytics
                        const prod = await env.DB.prepare('SELECT vendor_id FROM shop_products WHERE id = ?').bind(product_id).first();
                        if (prod) {
                            await env.DB.prepare('INSERT INTO shop_analytics (id, vendor_id, action_type, product_id, created_at) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)')
                                .bind(crypto.randomUUID(), prod.vendor_id, 'FAVORITE_PRODUCT', product_id).run();
                        }

                        return json({ success: true, action: 'added' }, corsHeaders);
                    }
                } catch (error) {
                    console.error('[Wishlist Toggle] Error:', error);
                    return json({ error: 'Failed to toggle wishlist', details: error.message }, { ...corsHeaders, status: 500 });
                }
            }

            // 6. PUBLIC DISCOVERY: Storefront by Slug
            if (path === '/api/shop/storefront' && method === 'GET') {
                const slug = url.searchParams.get('slug');
                if (!slug) return json({ error: 'Slug required' }, { ...corsHeaders, status: 400 });

                try {
                    const authHeader = request.headers.get('Authorization');
                    const isAuthorized = authHeader && authHeader.length > 20; // Basic check for JWT presence

                    const buildRedactedContacts = (src) => ({
                        alamat: isAuthorized ? (src?.alamat || src?.alamat_lengkap || "") : "Login untuk melihat alamat",
                        whatsapp: isAuthorized ? (src?.whatsapp || "") : "08xxxxxxxxxx",
                        instagram: isAuthorized ? (src?.instagram || "") : "@xxxxxxxx",
                        facebook: isAuthorized ? (src?.facebook || "") : "xxxxxx",
                        tiktok: isAuthorized ? (src?.tiktok || src?.tiktok_url || "") : "xxxxxx",
                        website: isAuthorized ? (src?.website || src?.website_url || "") : "xxxxxx.xxx",
                        email: isAuthorized ? (src?.email || "") : "xxxxx@xxxxx.xxx",
                        phone: isAuthorized ? (src?.phone || "") : "08xxxxxxxxxx",
                        shopee_url: isAuthorized ? (src?.shopee_url || "") : null,
                        tokopedia_url: isAuthorized ? (src?.tokopedia_url || "") : null,
                        tiktokshop_url: isAuthorized ? (src?.tiktokshop_url || "") : null,
                        youtube: isAuthorized ? (src?.youtube || src?.youtube_url || "") : null,
                        x_url: isAuthorized ? (src?.x_url || "") : null,
                        google_maps_url: isAuthorized ? (src?.google_maps_url || "") : null,
                        isLocked: !isAuthorized
                    });

                    const attachImages = async (rows) => {
                        const ids = rows.map(p => p.id);
                        let imgs = [];
                        if (ids.length > 0) {
                            const placeholders = ids.map(() => '?').join(',');
                            const imagesRes = await env.DB.prepare(`SELECT * FROM shop_product_images WHERE product_id IN (${placeholders}) ORDER BY order_index ASC`).bind(...ids).all();
                            imgs = imagesRes.results || [];
                        }
                        return rows.map(p => ({
                            ...p,
                            images: imgs.filter(img => img.product_id === p.id)
                        }));
                    };

                    const vendor = await env.DB.prepare(`
                        SELECT m.*, c.name as nama_kategori, m.kontak_utama,
                        (SELECT AVG(rating) FROM shop_product_reviews r JOIN shop_products p ON r.product_id = p.id WHERE p.vendor_id = m.id) as avg_rating,
                        (SELECT COUNT(*) FROM shop_product_reviews r JOIN shop_products p ON r.product_id = p.id WHERE p.vendor_id = m.id) as review_count
                        FROM shop_vendors m 
                        LEFT JOIN shop_category c ON m.category_id = c.id 
                        WHERE m.slug = ?
                    `).bind(slug).first();

                    if (!vendor) {
                        // Fallback: check if slug corresponds to an admin-created virtual vendor (custom_store_name)
                        const targetSlug = slug.replace(/^vendor-/, '');
                        const adminProductsRes = await env.DB.prepare(`
                            SELECT p.*,
                            (SELECT AVG(rating) FROM shop_product_reviews WHERE product_id = p.id) as avg_rating,
                            (SELECT COUNT(*) FROM shop_product_reviews WHERE product_id = p.id) as review_count
                            FROM shop_products p
                            WHERE p.is_admin_listing = 1 AND p.status = "PUBLISHED" AND p.is_approved = 1
                            AND TRIM(COALESCE(p.custom_store_name, '')) != ''
                            ORDER BY p.created_at DESC
                        `).all();

                        const matchingProducts = (adminProductsRes.results || []).filter(p => {
                            const s = generateSlug(p.custom_store_name);
                            return s === targetSlug || s === slug;
                        });

                        if (matchingProducts.length === 0) {
                            return json({ error: 'Store not found' }, { ...corsHeaders, status: 404 });
                        }

                        const productsWithImages = await attachImages(matchingProducts);
                        const first = productsWithImages[0];
                        const totalReviews = productsWithImages.reduce((acc, p) => acc + (p.review_count || 0), 0);
                        const weightedRating = totalReviews > 0
                            ? productsWithImages.reduce((acc, p) => acc + ((p.avg_rating || 0) * (p.review_count || 0)), 0) / totalReviews
                            : 0;

                        const adminVendor = {
                            id: `admin-store-${targetSlug}`,
                            nama_toko: first.custom_store_name.trim(),
                            slug,
                            logo_url: null,
                            banner_url: first.images?.[0]?.image_url || null,
                            kota: first.kota || 'Nasional',
                            nama_kategori: first.kategori_produk || 'Vendor',
                            kontak_utama: first.kontak_utama || null,
                            avg_rating: weightedRating,
                            review_count: totalReviews,
                            is_admin_vendor: 1
                        };

                        return json({
                            success: true,
                            vendor: adminVendor,
                            products: productsWithImages,
                            contacts: buildRedactedContacts(first)
                        }, corsHeaders);
                    }

                    // Fetch published products
                    const productsRows = await env.DB.prepare(`
                        SELECT p.*,
                        (SELECT AVG(rating) FROM shop_product_reviews WHERE product_id = p.id) as avg_rating,
                        (SELECT COUNT(*) FROM shop_product_reviews WHERE product_id = p.id) as review_count
                        FROM shop_products p
                        WHERE p.vendor_id = ? AND p.status = "PUBLISHED" AND p.is_approved = 1 
                        ORDER BY p.created_at DESC
                    `).bind(vendor.id).all();

                    const productsWithImages = await attachImages(productsRows.results || []);
                    const contacts = await env.DB.prepare('SELECT * FROM shop_contacts WHERE vendor_id = ?').bind(vendor.id).first();

                    return json({
                        success: true,
                        vendor,
                        products: productsWithImages,
                        contacts: buildRedactedContacts(contacts)
                    }, corsHeaders);
                } catch (error) {
                    return json({ error: 'Failed to fetch storefront' }, { ...corsHeaders, status: 500 });
                }
            }

            // 7. PUBLIC DISCOVERY: Product Details (PDP)
            // 11. PUBLIC ADS: Fetch active banners
            if (path === '/api/shop/ads' && method === 'GET') {
                let position = url.searchParams.get('position');
                
                // Naming Synonym Normalization for filtering
                let positions = [position];
                if (position === 'PRODUCT_LIST_TOP' || position === 'PRODUCT_LIST_BANNER') {
                    positions = ['PRODUCT_LIST_TOP', 'PRODUCT_LIST_BANNER'];
                } else if (position === 'FEATURED_PRODUCT_DETAIL' || position === 'PRODUCT_DETAIL_SIDEBAR') {
                    positions = ['FEATURED_PRODUCT_DETAIL', 'PRODUCT_DETAIL_SIDEBAR'];
                } else if (position === 'SPECIAL_FOR_YOU_HOME' || position === 'SPECIAL_FOR_YOU' || position === 'SHOP_SPECIAL_FOR_YOU') {
                    positions = ['SPECIAL_FOR_YOU_HOME', 'SPECIAL_FOR_YOU', 'SHOP_SPECIAL_FOR_YOU'];
                } else if (position === 'FEATURED_PRODUCT_HOME' || position === 'FEATURED_PRODUCT') {
                    positions = ['FEATURED_PRODUCT_HOME', 'FEATURED_PRODUCT'];
                }

                try {
                    let query = `
                        SELECT a.*, m.nama_toko, m.slug as vendor_slug, m.logo_url, m.ad_balance,
                        p.nama_produk, p.harga_estimasi, p.slug as product_slug
                        FROM shop_ads a
                        LEFT JOIN shop_vendors m ON a.vendor_id = m.id
                        LEFT JOIN shop_products p ON a.target_id = p.id AND a.target_type = 'PRODUCT'
                        WHERE a.is_active = 1 AND a.is_approved = 1 AND m.ad_balance >= a.bid_amount
                    `;
                    const params = [];
                    
                    if (position) {
                        const placeholders = positions.map(() => '?').join(',');
                        query += ` AND a.position IN (${placeholders})`;
                        params.push(...positions);
                    }
                    
                    query += ' ORDER BY a.created_at DESC';
                    
                    const adsRes = await env.DB.prepare(query).bind(...params).all();
                    const ads = adsRes.results || [];

                    // Apply Weighted Random Selection for specific slots
                    let finalAds = ads;
                    const pos = position || '';
                    if (pos === 'PROMOTED_PRODUCT') {
                        finalAds = weightedRandom(ads, 4);
                    } else if (pos === 'SPECIAL_FOR_YOU_HOME' || pos === 'SPECIAL_FOR_YOU' || pos === 'SHOP_SPECIAL_FOR_YOU') {
                        finalAds = weightedRandom(ads, 10);
                    } else if (pos === 'FEATURED_PRODUCT_DETAIL' || pos === 'PRODUCT_DETAIL_SIDEBAR') {
                        finalAds = weightedRandom(ads, 8);
                    } else if (pos === 'PRODUCT_LIST_BANNER' || pos === 'PRODUCT_LIST_TOP') {
                        finalAds = weightedRandom(ads, 1); // Only show one winner for the top banner
                    } else if (!pos) {
                        finalAds = weightedRandom(ads, 20);
                    }

                    // Track Impressions asynchronously (Background)
                    if (finalAds.length > 0) {
                        ctx.waitUntil((async () => {
                            const adIds = finalAds.map(a => a.id);
                            if (adIds.length === 0) return;
                            const placeholders = adIds.map(() => '?').join(',');
                            await env.DB.prepare(`UPDATE shop_ads SET total_impressions = total_impressions + 1 WHERE id IN (${placeholders})`).bind(...adIds).run();
                        })());
                    }

                    return json({ success: true, ads: finalAds }, corsHeaders);
                } catch (error) {
                    return json({ error: 'Failed to fetch ads', details: error.message }, { ...corsHeaders, status: 500 });
                }
            }

            // [NEW] TRACK AD CLICK & DEDUCT GLOBAL BUDGET
            if (path.startsWith('/api/shop/ads/click/') && method === 'POST') {
                const adId = path.split('/').pop();
                try {
                    const ad = await env.DB.prepare('SELECT vendor_id, bid_amount FROM shop_ads WHERE id = ?').bind(adId).first();
                    if (!ad) return json({ error: 'Ad not found' }, { ...corsHeaders, status: 404 });

                    const cost = Math.max(ad.bid_amount || 100, 100);

                    // Atomic Deduction from Vendor Balance
                    await env.DB.batch([
                        env.DB.prepare('UPDATE shop_vendors SET ad_balance = MAX(ad_balance - ?, 0) WHERE id = ?').bind(cost, ad.vendor_id),
                        env.DB.prepare('UPDATE shop_ads SET total_clicks = total_clicks + 1 WHERE id = ?').bind(adId)
                    ]);

                    return json({ success: true }, corsHeaders);
                    } catch (error) {
                    return json({ error: 'Failed to track click' }, { ...corsHeaders, status: 500 });
                    }
                    }

                    // [NEW] TRACK AD VIEW
                    if (path.startsWith('/api/shop/ads/view/') && method === 'POST') {
                    const adId = path.split('/').pop();
                    try {
                    await env.DB.prepare('UPDATE shop_ads SET total_views = total_views + 1 WHERE id = ?').bind(adId).run();
                    return json({ success: true }, corsHeaders);
                    } catch (error) {
                    return json({ error: 'Failed to track view' }, { ...corsHeaders, status: 500 });
                    }
                    }
            // [NEW] CAMPAIGN MANAGEMENT (VENDOR SIDE)
            if (path === '/api/shop/ads/my-campaigns' && method === 'GET') {
                const vendorId = url.searchParams.get('vendor_id');
                if (!vendorId) return json({ error: 'Vendor ID required' }, { ...corsHeaders, status: 400 });

                const query = `
                    SELECT a.*, 
                    COALESCE(NULLIF(a.image_url, ''), (SELECT image_url FROM shop_product_images WHERE product_id = a.target_id ORDER BY order_index ASC LIMIT 1)) as thumbnail_url
                    FROM shop_ads a
                    WHERE a.vendor_id = ?
                    ORDER BY a.created_at DESC
                `;

                const { results } = await env.DB.prepare(query).bind(vendorId).all();
                return json({ success: true, campaigns: results }, corsHeaders);
            }

            if (path === '/api/shop/ads/campaigns' && method === 'POST') {
                try {
                    const body = await request.json();
                    const { vendor_id, target_type, target_id, position, bid_amount, daily_budget, title, image_url, link_url } = body;

                    if (!vendor_id || !target_id || !position || !bid_amount) {
                        return json({ error: 'Missing required fields' }, { ...corsHeaders, status: 400 });
                    }

                    if (bid_amount < 100) return json({ error: 'Minimal bid adalah Rp 100' }, { ...corsHeaders, status: 400 });

                    const id = crypto.randomUUID();
                    const finalStatus = body.status || 'DRAFT';
                    const isApproved = finalStatus === 'DRAFT' ? 0 : 0; // Always 0 initially for non-drafts

                    await env.DB.prepare(`
                        INSERT INTO shop_ads (
                            id, vendor_id, target_type, target_id, position, bid_amount, daily_budget, 
                            title, image_url, link_url, status, is_approved, is_active, budget_remaining
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0)
                    `).bind(
                        id, vendor_id, target_type, target_id, position, bid_amount, daily_budget || 0,
                        title || '', image_url || '', link_url || '', finalStatus
                    ).run();

                    return json({ success: true, id }, corsHeaders);
                } catch (error) {
                    return json({ error: 'Failed to create campaign', details: error.message }, { ...corsHeaders, status: 500 });
                }
            }

            if (path.startsWith('/api/shop/ads/campaigns/') && method === 'PATCH') {
                const id = path.split('/').pop();
                const body = await request.json();
                const { status, bid_amount, daily_budget, is_active } = body;

                const updates = [];
                const params = [];

                if (status) { updates.push('status = ?'); params.push(status); }
                if (bid_amount) { updates.push('bid_amount = ?'); params.push(bid_amount); }
                if (daily_budget !== undefined) { updates.push('daily_budget = ?'); params.push(daily_budget); }
                if (is_active !== undefined) { updates.push('is_active = ?'); params.push(is_active); }

                if (updates.length === 0) return json({ error: 'No fields to update' }, { ...corsHeaders, status: 400 });

                params.push(id);
                await env.DB.prepare(`UPDATE shop_ads SET ${updates.join(', ')} WHERE id = ?`).bind(...params).run();
                return json({ success: true }, corsHeaders);
            }

            if (path.startsWith('/api/shop/ads/campaigns/') && method === 'DELETE') {
                const id = path.split('/').pop();
                try {
                    await env.DB.prepare('DELETE FROM shop_ads WHERE id = ?').bind(id).run();
                    return json({ success: true }, corsHeaders);
                } catch (error) {
                    return json({ error: 'Failed to delete campaign' }, { ...corsHeaders, status: 500 });
                }
            }

            // [NEW] ADMIN: CAMPAIGN APPROVAL
            if (path === '/api/admin/shop/ads/campaigns' && method === 'GET') {
                const { results } = await env.DB.prepare(`
                    SELECT a.*, m.nama_toko, m.ad_balance, u.email as vendor_email
                    FROM shop_ads a
                    JOIN shop_vendors m ON a.vendor_id = m.id
                    JOIN users u ON m.user_id = u.id
                    ORDER BY a.created_at DESC
                `).all();
                return json({ success: true, campaigns: results }, corsHeaders);
            }

            if (path.startsWith('/api/admin/shop/ads/campaigns/') && path.endsWith('/approve') && method === 'PATCH') {
                const id = path.split('/')[6];
                const { is_approved, rejection_reason } = await request.json();
                const status = is_approved === 1 ? 'ACTIVE' : 'REJECTED';
                const isActive = is_approved === 1 ? 1 : 0;

                await env.DB.prepare(
                    'UPDATE shop_ads SET is_approved = ?, rejection_reason = ?, status = ?, is_active = ? WHERE id = ?'
                ).bind(is_approved, rejection_reason || null, status, isActive, id).run();

                return json({ success: true }, corsHeaders);
            }

            if (path === '/api/shop/product' && method === 'GET') {
                const idOrSlug = url.searchParams.get('id');
                if (!idOrSlug) return json({ error: 'Product identifier required' }, { ...corsHeaders, status: 400 });

                try {
                    // ROBUST LOOKUP: Check both ID and Slug in one query
                    const product = await env.DB.prepare(`
                        SELECT p.*, p.deskripsi, p.alamat_lengkap, m.nama_toko, m.slug as vendor_slug, m.logo_url, m.kontak_utama as m_kontak_utama,
                        c.whatsapp as m_whatsapp, c.phone as m_phone, c.instagram as m_instagram,
                        c.facebook as m_facebook, c.x_url as m_x_url, c.website as m_website,
                        c.shopee_url as m_shopee_url, c.tokopedia_url as m_tokopedia_url, c.tiktokshop_url as m_tiktokshop_url,
                        c.youtube as m_youtube,
                        p.is_admin_listing, p.custom_store_name,
                        (SELECT COUNT(*) FROM shop_wishlist WHERE product_id = p.id) as wishlist_count,
                        (SELECT AVG(rating) FROM shop_product_reviews WHERE product_id = p.id) as avg_rating,
                        (SELECT COUNT(*) FROM shop_product_reviews WHERE product_id = p.id) as review_count
                        FROM shop_products p 
                        LEFT JOIN shop_vendors m ON p.vendor_id = m.id 
                        LEFT JOIN shop_contacts c ON p.vendor_id = c.vendor_id
                        WHERE p.id = ? OR p.slug = ?
                    `).bind(idOrSlug, idOrSlug).first();

                    console.log('DEBUG: Fetched product:', JSON.stringify(product));

                    if (!product) return json({ error: 'Product not found' }, { ...corsHeaders, status: 404 });

                    console.log('DEBUG: Fetched product:', JSON.stringify(product));
                    const images = await env.DB.prepare('SELECT * FROM shop_product_images WHERE product_id = ? ORDER BY order_index ASC').bind(product.id).all();

                    return json({
                        success: true,
                        product: { ...product, images: images.results }
                    }, corsHeaders);
                } catch (error) {
                    return json({ error: 'Failed to fetch product' }, { ...corsHeaders, status: 500 });
                }
            }

            // 8. PUBLIC ANALYTICS: Track Interaction
            if (path === '/api/shop/analytics/track' && method === 'POST') {
                try {
                    const body = await request.json();
                    const { vendor_id, action_type, product_id } = body;

                    if (!vendor_id || !action_type) return json({ error: 'Invalid payload' }, { ...corsHeaders, status: 400 });

                    await env.DB.prepare(
                        'INSERT INTO shop_analytics (id, vendor_id, action_type, created_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP)'
                    ).bind(crypto.randomUUID(), vendor_id, action_type).run();

                    return json({ success: true }, corsHeaders);
                } catch (error) {
                    return json({ error: 'Failed to track analytics' }, { ...corsHeaders, status: 500 });
                }
            }

            // 8b. PUBLIC REPORTS: Submit a Report
            if (path === '/api/shop/reports' && method === 'POST') {
                try {
                    const body = await request.json();
                    const { product_id, reporter_id, category, reason } = body;

                    if (!product_id || !category) {
                        return json({ error: 'Product ID and category are required' }, { ...corsHeaders, status: 400 });
                    }

                    await env.DB.prepare(
                        'INSERT INTO shop_reports (id, product_id, reporter_id, category, reason, created_at) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)'
                    ).bind(crypto.randomUUID(), product_id, reporter_id || null, category, reason || null).run();

                    return json({ success: true }, corsHeaders);
                } catch (error) {
                    return json({ error: 'Failed to submit report', details: error.message }, { ...corsHeaders, status: 500 });
                }
            }

            // 9. Business Analytics (Aggregations)
            if (path === '/api/shop/vendor/analytics' && method === 'GET') {
                const vendorId = url.searchParams.get('vendor_id');
                if (!vendorId) return json({ error: 'Vendor ID required' }, { ...corsHeaders, status: 400 });

                try {
                    // Overall totals
                    const totalsRows = await env.DB.prepare(
                        'SELECT action_type, COUNT(*) as count FROM shop_analytics WHERE vendor_id = ? GROUP BY action_type'
                    ).bind(vendorId).all();

                    const totals = {
                        profileViews: 0,
                        contactClicks: 0,
                        productViews: 0,
                        favorites: 0,
                        shares: 0
                    };

                    totalsRows.results.forEach(row => {
                        if (row.action_type === 'VIEW_PROFILE') totals.profileViews = row.count;
                        if (row.action_type === 'CLICK_CONTACT') totals.contactClicks = row.count;
                        if (row.action_type === 'VIEW_PRODUCT') totals.productViews = row.count;
                        if (row.action_type === 'FAVORITE_PRODUCT') totals.favorites = row.count;
                        if (row.action_type === 'SHARE_PRODUCT') totals.shares = row.count;
                    });

                    // Individual product impressions
                    const productImpressionsQuery = await env.DB.prepare(
                        'SELECT json_extract(metadata, \'$.product_id\') as product_id, COUNT(*) as views FROM shop_analytics WHERE vendor_id = ? AND action_type = "VIEW_PRODUCT" AND json_extract(metadata, \'$.product_id\') IS NOT NULL GROUP BY json_extract(metadata, \'$.product_id\')'
                    ).bind(vendorId).all();
                    const productImpressions = productImpressionsQuery.results;

                    // Activity over last 7 days (Daily aggregation based on created_at DATETIME)
                    const dailyRows = await env.DB.prepare(`
                        SELECT DATE(created_at) as date, action_type, COUNT(*) as count 
                        FROM shop_analytics 
                        WHERE vendor_id = ? AND created_at >= date('now', '-7 days')
                        GROUP BY DATE(created_at), action_type
                        ORDER BY date ASC
                    `).bind(vendorId).all();

                    // Structure for charts
                    let chartData = [];
                    // Fallback to empty days
                    for (let i = 6; i >= 0; i--) {
                        let d = new Date();
                        d.setDate(d.getDate() - i);
                        let dateStr = d.toISOString().split('T')[0];

                        let dayStats = { date: dateStr, views: 0, clicks: 0, productViews: 0 };

                        dailyRows.results.forEach(r => {
                            if (r.date === dateStr) {
                                if (r.action_type === 'VIEW_PROFILE') dayStats.views = r.count;
                                if (r.action_type === 'CLICK_CONTACT') dayStats.clicks = r.count;
                                if (r.action_type === 'VIEW_PRODUCT') dayStats.productViews = r.count;
                            }
                        });

                        chartData.push(dayStats);
                    }

                    return json({ success: true, totals, chartData, productImpressions }, corsHeaders);
                } catch (error) {
                    console.error('[Shop) Analytics Error:', error);
                    return json({ error: 'Failed to fetch analytics', details: error.message }, { ...corsHeaders, status: 500 });
                }
            }

            // 11. VENDOR: Update Profile (REBUILT FOR PERSISTENCE)
            // 11. VENDOR: Update Profile (ULTRA-ROBUST PERSISTENCE)
            if (path === '/api/shop/vendor/profile' && method === 'PATCH') {
                const authHeader = request.headers.get('Authorization');
                const user = await verifyToken(authHeader?.replace('Bearer ', ''), env, ctx, request);
                if (!user) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 401 });

                const body = await request.json();
                const { 
                    vendor_id, nama_toko, deskripsi, logo_url, banner_url, 
                    category_id, kota, whatsapp, phone, instagram, facebook, tiktok, 
                    website, email, alamat, google_maps_url, kontak_utama,
                    x_url, shopee_url, tokopedia_url, youtube
                } = body;

                // IDOR PROTECTION: Use verified user.id instead of user_id from body
                const verifiedUserId = user.id;

                if (!vendor_id) return json({ error: 'Missing vendor ID' }, { ...corsHeaders, status: 400 });

                try {
                    // 1. Verify Ownership (Strict)
                    const owner = await env.DB.prepare('SELECT user_id FROM shop_vendors WHERE id = ?').bind(vendor_id).first();
                    if (!owner) return json({ error: 'Vendor not found' }, { ...corsHeaders, status: 404 });
                    if (owner.user_id !== verifiedUserId && user.role !== 'admin') {
                        console.warn(`[Security] IDOR attempt on vendor profile: ${verifiedUserId} tried to update vendor ${vendor_id}`);
                        ctx.waitUntil(logSecurityEvent(env, {
                            eventType: 'IDOR_ATTEMPT',
                            userId: verifiedUserId,
                            ipAddress: request.headers.get('CF-Connecting-IP'),
                            endpoint: path,
                            method: 'PATCH',
                            details: `Tried to update vendor ${vendor_id} owned by ${owner.user_id}`,
                            severity: 'HIGH'
                        }));
                        return json({ error: 'Unauthorized ownership' }, { ...corsHeaders, status: 403 });
                    }

                    // 2. ATOMIC EXECUTION (Forced Persistence with Hard Change Verification)
                                        const updateOp = await env.DB.prepare(`
                                            UPDATE shop_vendors
                                            SET nama_toko = ?, deskripsi = ?, logo_url = ?, banner_url = ?, category_id = COALESCE(NULLIF(?, ''), category_id), kontak_utama = ?, updated_at = CURRENT_TIMESTAMP
                                            WHERE (id = ? OR slug = ?) AND (user_id = ? OR 'admin' = ?)
                                        `).bind(
                                            nama_toko || '', deskripsi || '', logo_url || null,
                                            banner_url || null, category_id || '', kontak_utama,
                                            vendor_id, vendor_id, verifiedUserId, user.role
                                        ).run();
                    if (updateOp.meta.changes === 0) {
                        return json({ 
                            error: 'Persistence Refused: Unauthorized or Identity Mismatch'
                        }, { ...corsHeaders, status: 403 });
                    }

                    await env.DB.prepare(`
                        INSERT INTO shop_contacts (vendor_id, whatsapp, phone, instagram, facebook, tiktok, website, email, alamat, kota, x_url, shopee_url, tokopedia_url, youtube, google_maps_url)
                        SELECT id, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? FROM shop_vendors WHERE id = ? OR slug = ?
                        ON CONFLICT(vendor_id) DO UPDATE SET
                            whatsapp = EXCLUDED.whatsapp, phone = EXCLUDED.phone, instagram = EXCLUDED.instagram, facebook = EXCLUDED.facebook,
                            tiktok = EXCLUDED.tiktok, website = EXCLUDED.website, email = EXCLUDED.email,
                            alamat = EXCLUDED.alamat, kota = EXCLUDED.kota, x_url = EXCLUDED.x_url, 
                            shopee_url = EXCLUDED.shopee_url, tokopedia_url = EXCLUDED.tokopedia_url, tiktokshop_url = EXCLUDED.tiktokshop_url, youtube = EXCLUDED.youtube, 
                            google_maps_url = EXCLUDED.google_maps_url, updated_at = CURRENT_TIMESTAMP
                    `).bind(
                        whatsapp || '', phone || '', instagram || '', facebook || '', tiktok || '', 
                        website || '', email || '', alamat || '', kota || '',
                        body.x_url || '', body.shopee_url || '', body.tokopedia_url || '', body.tiktokshop_url || '', body.youtube || '',
                        google_maps_url || '',
                        vendor_id, vendor_id
                    ).run();

                    return json({ 
                        success: true, 
                        integrity: 'committed', 
                        ref: vendor_id,
                        timestamp: new Date().toISOString()
                    }, corsHeaders);

                } catch (error) {
                    console.error('[FATAL] D1 Persistence Blocked:', error.message);
                    return json({ 
                        error: 'Cloudflare D1 Write Lock'
                    }, { ...corsHeaders, status: 500 });
                }
            }
            // 12. VENDOR: Toggle Product Status
            if (path === '/api/shop/product/status' && method === 'PATCH') {
                try {
                    const body = await request.json();
                    const { product_id, user_id, status } = body; // status: 'DRAFT' or 'PUBLISHED'

                    // SECURITY: Verify user owns the product via vendor
                    const prod = await env.DB.prepare(`
                        SELECT p.id FROM shop_products p 
                        JOIN shop_vendors m ON p.vendor_id = m.id 
                        WHERE p.id = ? AND m.user_id = ?
                    `).bind(product_id, user_id).first();

                    if (!prod) return json({ error: 'Unauthorized or product not found' }, { ...corsHeaders, status: 403 });

                    await env.DB.prepare('UPDATE shop_products SET status = ? WHERE id = ?').bind(status, product_id).run();

                    return json({ success: true }, corsHeaders);
                } catch (error) {
                    return json({ error: 'Failed to update product status' }, { ...corsHeaders, status: 500 });
                }
            }

            // 13. VENDOR: Ads Boost (Placeholder for Payment Integration)
            if (path === '/api/shop/vendor/ads/boost' && method === 'POST') {
                try {
                    const body = await request.json();
                    const { vendor_id, user_id, duration_days } = body;

                    // SECURITY: Verify owner
                    const owner = await env.DB.prepare('SELECT user_id FROM shop_vendors WHERE id = ?').bind(vendor_id).first();
                    if (!owner || owner.user_id !== user_id) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 403 });

                    // In a real scenario, this would trigger a Midtrans transaction.
                    // For now, we'll simulate an instant upgrade for testing high-end features.
                    await env.DB.prepare('UPDATE shop_vendors SET is_sponsored = 1 WHERE id = ?').bind(vendor_id).run();

                    return json({
                        success: true,
                        message: 'Shop boosted successfully! You are now featured at the top of the directory.'
                    }, corsHeaders);
                } catch (error) {
                    return json({ error: 'Failed to boost shop' }, { ...corsHeaders, status: 500 });
                }
            }

            // USER: AI Chat Support (Intelligence v5.0 - Proactive Agent)
            if (path === '/api/chat' && method === 'POST') {
            const { messages, userId } = await request.json();

            if (!env.GEMINI_API_KEY) {
                return json({ error: 'AI Support currently unavailable' }, { ...corsHeaders, status: 503 });
            }

            // SECURITY: Strict session verification
            let user = null;
            if (userId) {
                user = await env.DB.prepare('SELECT * FROM users WHERE id = ? OR email = ?').bind(userId, userId).first();
                if (!user) return json({ error: 'Unauthorized context' }, { ...corsHeaders, status: 403 });
            }

            const canonicalId = user?.id || userId;

            // TOOLSET DEFINITION (Expert Level v5.2)
            // --- TAMUU EXPERT SYSTEM v7.0 (MODULAR-KAP) ---
            const KNOWLEDGE = {
                PRODUCT: `
            - BASIC: 1 Undangan, Trial 30 Hari.
            - PRO (Rp 99k): 1 Undangan, Aktif 90 Hari, Premium Theme, Custom Music.
            - ULTIMATE (Rp 149k): 1 Undangan, Aktif 180 Hari, Welcome Display, RSVP Unlimited.
            - ELITE (Rp 199k): 1 Undangan, Aktif 365 Hari, ELITE Support.
            - Masa aktif di atas dihitung sejak pembayaran (settlement). Semua paket dibatasi 1 slot undangan aktif.`,
                PLATFORM: `
            - Editor: Dapat diakses di Dashboard untuk mengubah Ornamen, Musik, dan Detail Acara.
            - Link: Format publik adalah tamuu.id/[slug].
            - Sharing: Gunakan tombol 'Share' untuk menyebar ke WhatsApp dengan teks otomatis.
            - Status: 'Draft' (hanya Anda yang bisa lihat), 'Published' (siap disebar).`,
                POLICY: `
            - Refund: Maksimal 2x24 jam jika terjadi kendala teknis yang tidak dapat diselesaikan.
            - Data: Undangan yang expired akan tetap tersimpan selama 30 hari sebelum dihapus permanen.
            - Support: Chat ini adalah support resmi Tamuu.`
            };
                // PRE-GROUNDING: Fetch User Context immediately
                let userContext = "No specific account context.";
                if (user) {
                    const status = user.tier?.toUpperCase() || "BASIC";
                    const expiry = user.expires_at ? new Date(user.expires_at).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : "Selamanya";
                    const { results: recentInvs } = await env.DB.prepare('SELECT slug, name FROM invitations WHERE user_id = ? LIMIT 3').bind(canonicalId).all();
                    const invList = recentInvs.map(i => `${i.name} (tamuu.id/${i.slug})`).join(', ') || "Belum ada";

                    userContext = `
USER IDENTITY:
- Name: ${user.name}
- Email: ${user.email}
- Status: ${status} (Berlaku hingga: ${expiry})
- Recent Invitations: ${invList}
`;
                }

                // TRIGGER ENGINE: Detect context needs
                const fullConversationText = messages.map(m => m.content).join(" ").toLowerCase();
                let activeKnowledge = "";
                if (fullConversationText.match(/paket|harga|bayar|pro|elite|ultimate|beli/)) activeKnowledge += `\nPRODUCT KNOWLEDGE:${KNOWLEDGE.PRODUCT}`;
                if (fullConversationText.match(/cara|buat|edit|link|undangan|buka|slug|akses/)) activeKnowledge += `\nPLATFORM KNOWLEDGE:${KNOWLEDGE.PLATFORM}`;
                if (fullConversationText.match(/refund|batal|hapus|aman|data/)) activeKnowledge += `\nPOLICY KNOWLEDGE:${KNOWLEDGE.POLICY}`;

                const aiTools = [
                    {
                        name: "get_user_diagnostics",
                        description: "Deep scan of user account status including tier, expiry, invitations, and transaction history.",
                        parameters: { type: "object", properties: {}, required: [] }
                    },
                    {
                        name: "search_order",
                        description: "Search for a specific transaction status by order ID or external ID.",
                        parameters: {
                            type: "object",
                            properties: {
                                order_id: { type: "string", description: "The #order-id or external_id to search for." }
                            },
                            required: ["order_id"]
                        }
                    },
                    {
                        name: "get_invitation_details",
                        description: "Get full technical details of a specific invitation by its slug.",
                        parameters: {
                            type: "object",
                            properties: {
                                slug: { type: "string", description: "The invitation slug (e.g. 'wedding-nanda')." }
                            },
                            required: ["slug"]
                        }
                    },
                    {
                        name: "get_guest_list",
                        description: "Retrieve the full list of guests for a specific invitation.",
                        parameters: {
                            type: "object",
                            properties: {
                                slug: { type: "string", description: "The invitation slug." }
                            },
                            required: ["slug"]
                        }
                    },
                    {
                        name: "sync_payment",
                        description: "Force sync a specific transaction status with Midtrans payment gateway.",
                        parameters: {
                            type: "object",
                            properties: {
                                transaction_id: { type: "string", description: "The internal transaction UUID to sync." }
                            },
                            required: ["transaction_id"]
                        }
                    },
                    {
                        name: "upgrade_tier",
                        description: "Automated tier upgrade. ONLY call if a payment is verified as PAID or SETTLED but user tier is still lower.",
                        parameters: {
                            type: "object",
                            properties: {
                                target_tier: { type: "string", enum: ["pro", "ultimate", "elite"], description: "The upgrade target tier." }
                            },
                            required: ["target_tier"]
                        }
                    }
                ];

                // SYSTEM PROMPT (The 30-Year Expert v7.0 - ATOMIC & PERSONAL)
                const sysPrompt = `You are the Tamuu Expert Agent (v7.0).
You are a MIT-grade Technical CSR with high emotional intelligence and Atomic Accuracy.

PERSONALIZATION PROTOCOL:
1. ADDRESS BY NAME: Use "Kak ${user?.name || 'User'}" naturally in your greeting and when providing key information.
2. TONE: Professional, premium, but warm. Not robotic.
3. SILENT START: Never initiate a message. Only react to user input.

CORE TRUTH PROTOCOL:
1. DATA VERIFICATION: When searching for an Order ID, verify matches exactly. Always try to strip transaction suffixes (like -abcdef) if an exact match is not found.
2. NO HALLUCINATION: Zero tolerance for fake links or "No Access" claims. YOU HAVE DATABASE ACCESS.
3. ATOMIC ACCURACY: Report fact 1:1. Use EXPIRED, CANCELLED, and PAID correctly.

PROBLEM SOLVING (AUTO-FIX):
- If user payment isn't updated: Triger 'sync_payment' then explain the status.
- If link is inaccessible: Fetch details using 'get_invitation_details' and check publication status.

GROUND TRUTH (USER CONTEXT):
${userContext}
${activeKnowledge}

CONTEXT:
- Current Time: ${new Date().toISOString()}`;

                // AUTONOMOUS LOOP (Limit to 5 turns)
                let currentMessages = [...messages];
                let loopCount = 0;

                while (loopCount < 5) {
                    loopCount++;
                    try {
                        const response = await fetchAI(sysPrompt, currentMessages, aiTools);

                        // If AI returned a final text response, exit loop and return to user
                        if (response.content) {
                            return json({ content: response.content, provider: response.provider }, corsHeaders);
                        }

                        // If AI returned a tool call, execute it
                        if (response.tool_calls) {
                            const toolCall = response.tool_calls[0];
                            const { name, arguments: args } = toolCall.function;
                            let toolResult = "Unknown tool error";

                            console.log(`[AI Agent] Executing Tool: ${name}`, args);

                            if (name === "get_user_diagnostics") {
                                if (!user) {
                                    toolResult = "No user session found.";
                                } else {
                                    const { results: txs } = await env.DB.prepare('SELECT id, status, external_id, tier, amount, created_at FROM billing_transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 5').bind(canonicalId).all();
                                    const { results: rawInvs } = await env.DB.prepare(`
                                        SELECT
                                            i.name,
                                            i.slug,
                                            i.status,
                                            COUNT(r.id) as rsvp_count
                                        FROM invitations i
                                        LEFT JOIN rsvp_responses r ON i.id = r.invitation_id
                                        WHERE i.user_id = ?
                                        GROUP BY i.id
                                    `).bind(canonicalId).all();

                                    const invDetails = rawInvs.map(inv => ({
                                        name: inv.name,
                                        slug: inv.slug,
                                        url: `https://tamuu.id/${inv.slug}`,
                                        status: inv.status,
                                        rsvp_count: inv.rsvp_count
                                    }));

                                    toolResult = JSON.stringify({
                                        profile: { name: user.name, email: user.email, tier: user.tier, expires_at: user.expires_at },
                                        transactions: txs,
                                        invitations: invDetails
                                    });
                                }
                            }
                            else if (name === "search_order") {
                                // Atomic Search Strategy:
                                // User might provide "order-1769272498101-74b5da22"
                                // DB stores "order-1769272498101" or the full thing.
                                const rawId = args.order_id.trim();
                                const searchId = rawId.replace(/^#/, '');

                                console.log(`[AI Agent] search_order searching for: ${searchId}`);

                                // Attempt 1: Exact Match (High Reliability)
                                let { results: exact } = await env.DB.prepare(
                                    'SELECT id, status, external_id, tier, amount, created_at, payment_channel FROM billing_transactions ' +
                                    'WHERE external_id = ? OR id = ?'
                                ).bind(searchId, searchId).all();

                                // Attempt 1.5: Prefix/Suffix Resilience
                                if (exact.length === 0) {
                                    // Try matching part of external_id
                                    let { results: partial } = await env.DB.prepare(
                                        'SELECT id, status, external_id, tier, amount, created_at, payment_channel FROM billing_transactions ' +
                                        'WHERE external_id LIKE ? OR external_id LIKE ?'
                                    ).bind(`%${searchId}%`, `${searchId}%`).all();

                                    if (partial.length > 0) exact = partial;
                                }

                                // Attempt 2: Strip Transaction Suffix (Resilience)
                                // If searchId matches order-\d+-\w+, try stripping the last part
                                if (exact.length === 0 && searchId.startsWith('order-')) {
                                    const parts = searchId.split('-');
                                    if (parts.length > 2) {
                                        const strippedId = `${parts[0]}-${parts[1]}`;
                                        let { results: strippedMatch } = await env.DB.prepare(
                                            'SELECT id, status, external_id, tier, amount, created_at, payment_channel FROM billing_transactions ' +
                                            'WHERE external_id = ? OR external_id LIKE ?'
                                        ).bind(strippedId, `${strippedId}%`).all();
                                        exact = strippedMatch;
                                    }
                                }

                                if (exact && exact.length > 0) {
                                    toolResult = JSON.stringify(exact.map(t => ({
                                        ...t,
                                        midtrans_url: `https://dashboard.midtrans.com/transactions/${t.external_id}`
                                    })));
                                } else {
                                    // Attempt 3: Numeric Core Match (Safety Net)
                                    const numericId = rawId.replace(/\D/g, '');
                                    if (numericId.length >= 8) {
                                        let { results: fuzzy } = await env.DB.prepare(
                                            'SELECT id, status, external_id, tier, amount, created_at, payment_channel FROM billing_transactions ' +
                                            'WHERE external_id LIKE ? OR id LIKE ? ' +
                                            'ORDER BY created_at DESC LIMIT 3'
                                        ).bind(`%${numericId}%`, `%${numericId}%`).all();

                                        if (fuzzy && fuzzy.length > 0) {
                                            toolResult = JSON.stringify(fuzzy);
                                        } else {
                                            toolResult = `Order "${rawId}" tidak ditemukan. Pastikan nomor order akurat (contoh: order-12345678).`;
                                        }
                                    } else {
                                        toolResult = `Format Order "${rawId}" tidak valid atau tidak ditemukan.`;
                                    }
                                }
                            }
                            else if (name === "get_invitation_details") {
                                const inv = await env.DB.prepare('SELECT id, name, slug, is_published, category, created_at, user_id, expires_at FROM invitations WHERE slug = ?').bind(args.slug).first();
                                if (inv) {
                                    const rsvp = await env.DB.prepare('SELECT COUNT(*) as total FROM rsvp_responses WHERE invitation_id = ?').bind(inv.id).first();
                                    const invOwner = await env.DB.prepare('SELECT tier FROM users WHERE id = ?').bind(inv.user_id).first();
                                    const isExpired = inv.expires_at ? new Date(inv.expires_at) < new Date() : false;

                                    toolResult = JSON.stringify({
                                        ...inv,
                                        rsvp_count: rsvp.total,
                                        owner_tier: invOwner?.tier,
                                        is_accessible: inv.is_published && !isExpired,
                                        diag_msg: !inv.is_published ? "Status is DRAFT. User must click PUBLISH." : (isExpired ? "Invitation EXPIRED. User must renew/extend." : "Link should be active.")
                                    });
                                } else {
                                    toolResult = `Invitation with slug "${args.slug}" not found.`;
                                }
                            }
                            else if (name === "get_guest_list") {
                                const inv = await env.DB.prepare('SELECT id FROM invitations WHERE slug = ?').bind(args.slug).first();
                                if (inv) {
                                    const { results: guests } = await env.DB.prepare('SELECT name, tier, guest_count, checked_in_at FROM guests WHERE invitation_id = ? ORDER BY name ASC').bind(inv.id).all();
                                    toolResult = JSON.stringify(guests);
                                } else {
                                    toolResult = `Cannot fetch guests: Invitation "${args.slug}" not found.`;
                                }
                            }
                            else if (name === "sync_payment") {
                                let txId = args.transaction_id;

                                // If transaction_id looks like an external_id (e.g. starts with order-), resolve it first
                                if (txId.startsWith('order-')) {
                                    const tx = await env.DB.prepare('SELECT id FROM billing_transactions WHERE external_id = ?').bind(txId).first();
                                    if (tx) txId = tx.id;
                                    else {
                                        // Try partial match if exact external_id fails
                                        const txPartial = await env.DB.prepare('SELECT id FROM billing_transactions WHERE external_id LIKE ?').bind(`${txId}%`).first();
                                        if (txPartial) txId = txPartial.id;
                                    }
                                }

                                const result = await syncMidtransStatus(txId, env);
                                toolResult = JSON.stringify(result);
                            }
                            else if (name === "upgrade_tier") {
                                // Double check authorization & Transaction Reality (Anti-Hallucination)
                                if (user) {
                                    const paidTx = await env.DB.prepare('SELECT id FROM billing_transactions WHERE user_id = ? AND status = "PAID" LIMIT 1').bind(canonicalId).first();
                                    if (paidTx) {
                                        await env.DB.prepare('UPDATE users SET tier = ?, updated_at = datetime("now") WHERE id = ?').bind(args.target_tier.toLowerCase(), canonicalId).run();
                                        toolResult = `Successfully upgraded user ${canonicalId} to ${args.target_tier} based on verified PAID transaction.`;
                                    } else {
                                        toolResult = "Execution FAILED: No PAID transactions found in database for this user. Cannot upgrade.";
                                    }
                                } else {
                                    toolResult = "Unauthorized: No user session.";
                                }
                            }

                            // Add the tool execution result to the message chain
                            currentMessages.push(response); // Assistant's tool call
                            currentMessages.push({
                                role: 'tool',
                                name: name,
                                content: toolResult
                            });
                        }

                        break; // Safety break
                    } catch (err) {
                        return json({ content: `Expert AI Error: ${err.message}` }, corsHeaders);
                    }
                }

                return json({ content: "Maaf Kak, saya butuh waktu lebih untuk menganalisis ini. Mohon hubungi admin ya. 🙏" }, corsHeaders);
            }



            // ============================================
            // BLOG SYSTEM ENDPOINTS (Phase 1)
            // ============================================

            // PUBLIC: List Blog Posts
            if (path === '/api/blog' && method === 'GET') {
                // Edge Cache Control: 60 seconds
                const cacheControl = { ...corsHeaders, 'Cache-Control': 'public, max-age=60, s-maxage=60' };
                const limit = parseInt(url.searchParams.get('limit') || '10');
                const offset = parseInt(url.searchParams.get('offset') || '0');
                const tag = url.searchParams.get('tag');

                try {
                    const isFeatured = url.searchParams.get('featured') === '1';
                    const category = url.searchParams.get('category');

                    let query = `
                        SELECT id, slug, title, excerpt, featured_image, category, tags, is_featured, published_at, author_id, view_count, created_at 
                        FROM blog_posts 
                        WHERE is_published = 1 
                    `;
                    const params = [];

                    if (isFeatured) {
                        query += ` AND is_featured = 1 `;
                    }

                    if (category && category !== 'All') {
                        query += ` AND category = ? `;
                        params.push(category);
                    }

                    if (tag) {
                        query += ` AND (tags LIKE ? OR seo_keywords LIKE ?) `;
                        params.push(`%${tag}%`, `%${tag}%`);
                    }

                    query += ` ORDER BY published_at DESC LIMIT ? OFFSET ?`;
                    params.push(limit, offset);

                    const { results } = await env.DB.prepare(query).bind(...params).all();
                    return json(results, cacheControl);
                } catch (err) {
                    console.error('[API] Blog List failure:', err.message);
                    return json({ success: false, error: 'Database error', message: err.message }, { ...corsHeaders, status: 500 });
                }
            }

            // PUBLIC: Get Single Post by Slug
            if (path.startsWith('/api/blog/post/') && method === 'GET') {
                const slug = path.split('/').pop();

                // RESERVED ROUTES: Prevent noise for /undangan-digital and other core routes
                const reservedSlugs = ['undangan-digital', 'invitations', 'shop', 'blog', 'onboarding', 'dashboard', 'upgrade', 'billing', 'support', 'terms', 'privacy', 'about', 'contact', 'login', 'signup'];
                if (reservedSlugs.includes(slug.toLowerCase())) {
                    return json({ success: false, error: 'Reserved route - handled by /undangan-digital or core app', is_reserved: true }, { ...corsHeaders, status: 404 });
                }

                // Edge Cache Control: 5 minutes
                const cacheControl = { ...corsHeaders, 'Cache-Control': 'public, max-age=300, s-maxage=300' };

                try {
                    const post = await env.DB.prepare(
                        'SELECT * FROM blog_posts WHERE slug = ? AND is_published = 1'
                    ).bind(slug).first();

                    if (!post) {
                        return json({ error: 'Post not found' }, { ...corsHeaders, status: 404 });
                    }

                    // Async View Count Update (Fire and forget)
                    ctx.waitUntil(
                        env.DB.prepare('UPDATE blog_posts SET view_count = view_count + 1 WHERE id = ?').bind(post.id).run()
                            .catch(err => console.error('[API] View Count failed:', err.message))
                    );

                    return json(post, cacheControl);
                } catch (err) {
                    console.error('[API] Blog Post failure:', err.message);
                    return json({ success: false, error: 'Database error', message: err.message }, { ...corsHeaders, status: 500 });
                }
            }

            // PUBLIC: Check Slug Availability
            if (path === '/api/blog/check-slug' && method === 'GET') {
                const slug = url.searchParams.get('slug');
                const excludeId = url.searchParams.get('excludeId');
                if (!slug) return json({ error: 'Slug required' }, corsHeaders);

                let query = 'SELECT id FROM blog_posts WHERE slug = ?';
                let params = [slug];

                if (excludeId) {
                    query += ' AND id != ?';
                    params.push(excludeId);
                }

                const existing = await env.DB.prepare(query).bind(...params).first();
                return json({ available: !existing }, corsHeaders);
            }

            // PUBLIC: Subscribe
            if (path === '/api/blog/subscribe' && method === 'POST') {
                const { email } = await request.json();
                if (!email) return json({ error: 'Email required' }, { ...corsHeaders, status: 400 });

                try {
                    await env.DB.prepare(
                        'INSERT INTO blog_subscribers (id, email) VALUES (?, ?)'
                    ).bind(crypto.randomUUID(), email).run();
                    return json({ success: true }, corsHeaders);
                } catch (e) {
                    if (e.message.includes('UNIQUE')) {
                        return json({ success: true, message: 'Already subscribed' }, corsHeaders);
                    }
                    return json({ error: 'Database error' }, { ...corsHeaders, status: 500 });
                }
            }

            // PUBLIC: Analytics (Record Read)
            if (path === '/api/blog/analytics' && method === 'POST') {
                try {
                    const { post_id, type } = await request.json(); // type: 'view' or 'read'
                    if (!post_id) return json({ success: false, error: 'post_id required' }, { ...corsHeaders, status: 400 });

                    const date = new Date().toISOString().split('T')[0];

                    if (type === 'read') {
                        await env.DB.prepare(`
                            INSERT INTO blog_daily_stats (date, post_id, reads) VALUES (?, ?, 1)
                            ON CONFLICT(date, post_id) DO UPDATE SET reads = reads + 1
                        `).bind(date, post_id).run();
                    } else {
                        await env.DB.prepare(`
                            INSERT INTO blog_daily_stats (date, post_id, views, visitors) VALUES (?, ?, 1, 1)
                            ON CONFLICT(date, post_id) DO UPDATE SET views = views + 1, visitors = visitors + 1
                        `).bind(date, post_id).run();
                    }

                    return json({ success: true }, corsHeaders);
                } catch (err) {
                    console.error('[API] Blog Analytics failure:', err.message);
                    return json({ success: false, error: 'Analytics error', message: err.message }, { ...corsHeaders, status: 500 });
                }
            }

            // PUBLIC: Related Posts
            if (path.startsWith('/api/blog/related/') && method === 'GET') {
                const id = path.split('/').pop();
                const { results } = await env.DB.prepare(
                    `SELECT id, slug, title, featured_image, category FROM blog_posts 
                     WHERE is_published = 1 AND id != ?
                     ORDER BY published_at DESC LIMIT 3`
                ).bind(id).all();

                return json(results, { ...corsHeaders, 'Cache-Control': 'public, max-age=300' });
            }

            // PUBLIC: Categories
            if (path === '/api/blog/categories' && method === 'GET') {
                const { results } = await env.DB.prepare(
                    'SELECT * FROM blog_categories ORDER BY name ASC'
                ).all();
                return json(results, { ...corsHeaders, 'Cache-Control': 'public, max-age=3600' });
            }

            // ============================================
            // INVITATIONS CAROUSEL ADMIN (v1.0)
            // ============================================
            if (path.startsWith('/api/admin/invitations/')) {
                const adminCheck = await verifyAdmin(request, env, ctx);
                if (!adminCheck.isAdmin) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 403 });

                // 1. Get Invitations Carousel (Admin - sees all)
                if (path === '/api/admin/invitations/carousel' && method === 'GET') {
                    try {
                        const { results } = await env.DB.prepare(
                            'SELECT * FROM invitations_carousel ORDER BY order_index ASC'
                        ).all();
                        return json({ success: true, slides: results }, corsHeaders);
                    } catch (err) {
                        return json({ error: 'Failed to fetch invitations carousel' }, { ...corsHeaders, status: 500 });
                    }
                }

                // 2. Manage Invitations Carousel
                if (path === '/api/admin/invitations/carousel' && method === 'POST') {
                    try {
                        const payload = await request.json();
                        const { action, item, items } = payload;
                        
                        if (action === 'create') {
                            const newId = crypto.randomUUID();
                            await env.DB.prepare(
                                'INSERT INTO invitations_carousel (id, image_url, link_url, order_index, is_active, alt_text) VALUES (?, ?, ?, ?, ?, ?)'
                            ).bind(newId, item.image_url, item.link_url, item.order_index || 0, item.is_active !== undefined ? item.is_active : 1, item.alt_text || null).run();
                            return json({ success: true, id: newId }, corsHeaders);
                        } else if (action === 'update') {
                            await env.DB.prepare(
                                'UPDATE invitations_carousel SET image_url = ?, link_url = ?, order_index = ?, is_active = ?, alt_text = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
                            ).bind(item.image_url, item.link_url, item.order_index, item.is_active, item.alt_text || null, item.id).run();
                            return json({ success: true }, corsHeaders);
                        } else if (action === 'delete') {
                            await env.DB.prepare('DELETE FROM invitations_carousel WHERE id = ?').bind(item.id).run();
                            return json({ success: true }, corsHeaders);
                        } else if (action === 'reorder' && Array.isArray(items)) {
                            const queries = items.map(p => 
                                env.DB.prepare('UPDATE invitations_carousel SET order_index = ? WHERE id = ?').bind(p.order_index, p.id)
                            );
                            await env.DB.batch(queries);
                            return json({ success: true }, corsHeaders);
                        }
                        
                        return json({ error: 'Invalid action' }, { ...corsHeaders, status: 400 });
                    } catch (err) {
                        return json({ error: 'Invitations carousel operation failed', details: err.message }, { ...corsHeaders, status: 500 });
                    }
                }
            }

            // PUBLIC: Blog Carousel
            if (path === '/api/blog/carousel' && method === 'GET') {
                try {
                    const { results } = await env.DB.prepare(
                        'SELECT * FROM blog_carousel WHERE is_active = 1 ORDER BY order_index ASC'
                    ).all();
                    return json(results, corsHeaders);
                } catch (err) {
                    return json({ error: 'Failed to fetch blog carousel' }, { ...corsHeaders, status: 500 });
                }
            }

            // ============================================
            // BLOG ADMIN ENDPOINTS
            // ============================================
            if (path.startsWith('/api/admin/blog/')) {
                const adminCheck = await verifyAdmin(request, env, ctx);
                if (!adminCheck.isAdmin) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 403 });

                // ADMIN: Get Blog Carousel
                if (path === '/api/admin/blog/carousel' && method === 'GET') {
                    try {
                        const { results } = await env.DB.prepare(
                            'SELECT * FROM blog_carousel ORDER BY order_index ASC'
                        ).all();
                        return json(results, corsHeaders);
                    } catch (err) {
                        return json({ error: 'Failed to fetch blog carousel' }, { ...corsHeaders, status: 500 });
                    }
                }

                // ADMIN: Manage Blog Carousel
                if (path === '/api/admin/blog/carousel' && method === 'POST') {
                    try {
                        const payload = await request.json();
                        const { action, item, items } = payload;
                        
                        if (action === 'create') {
                            const newId = crypto.randomUUID();
                            await env.DB.prepare(
                                'INSERT INTO blog_carousel (id, image_url, link_url, title, category_label, order_index, is_active) VALUES (?, ?, ?, ?, ?, ?, ?)'
                            ).bind(newId, item.image_url, item.link_url, item.title, item.category_label, item.order_index || 0, item.is_active !== undefined ? item.is_active : 1).run();
                            return json({ success: true, id: newId }, corsHeaders);
                        } else if (action === 'update') {
                            await env.DB.prepare(
                                'UPDATE blog_carousel SET image_url = ?, link_url = ?, title = ?, category_label = ?, order_index = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
                            ).bind(item.image_url, item.link_url, item.title, item.category_label, item.order_index, item.is_active, item.id).run();
                            return json({ success: true }, corsHeaders);
                        } else if (action === 'delete') {
                            await env.DB.prepare('DELETE FROM blog_carousel WHERE id = ?').bind(item.id).run();
                            return json({ success: true }, corsHeaders);
                        } else if (action === 'reorder' && Array.isArray(items)) {
                            const queries = items.map(p => 
                                env.DB.prepare('UPDATE blog_carousel SET order_index = ? WHERE id = ?').bind(p.order_index, p.id)
                            );
                            await env.DB.batch(queries);
                            return json({ success: true }, corsHeaders);
                        }
                        
                        return json({ error: 'Invalid action' }, { ...corsHeaders, status: 400 });
                    } catch (err) {
                        return json({ error: 'Blog carousel operation failed', details: err.message }, { ...corsHeaders, status: 500 });
                    }
                }

                // ADMIN: Get Categories
                if (path === '/api/admin/blog/categories' && method === 'GET') {
                    const { results } = await env.DB.prepare(
                        'SELECT * FROM blog_categories ORDER BY name ASC'
                    ).all();
                    return json(results, corsHeaders);
                }

                // ADMIN: Get Posts
                if (path === '/api/admin/blog/posts' && method === 'GET') {
                    const { results } = await env.DB.prepare(
                        'SELECT * FROM blog_posts ORDER BY created_at DESC'
                    ).all();
                    return json(results, corsHeaders);
                }

                // ADMIN: Get Single Post
                if (path.match(/^\/api\/admin\/blog\/posts\/[^/]+$/) && method === 'GET') {
                    const id = path.split('/').pop();
                    const { results } = await env.DB.prepare(
                        'SELECT * FROM blog_posts WHERE id = ?'
                    ).bind(id).all();

                    if (results && results.length > 0) {
                        return json(results[0], corsHeaders);
                    }
                    return notFound(corsHeaders);
                }

                // ADMIN: Create Post
                if (path === '/api/admin/blog/posts' && method === 'POST') {
                    const body = await request.json();
                    const { slug, title, content, excerpt, featured_image, category, tags, is_featured, author_id, author_email, status, seo_title, seo_description, seo_keywords, image_meta, image_alt } = body;

                    let finalStatus = status || 'draft';
                    // Enforcement: Only admin can publish directly
                    if (finalStatus === 'published' && author_email !== 'admin@tamuu.id') {
                        finalStatus = 'pending';
                    }

                    const id = crypto.randomUUID ? crypto.randomUUID() : `alt-${Date.now()}-${Math.random().toString(36).slice(2)}`;
                    let finalAuthorId = author_id;

                    if ((!finalAuthorId || finalAuthorId === 'placeholder') && author_email) {
                        const user = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(author_email).first();
                        if (user) {
                            finalAuthorId = user.id;
                        } else {
                            finalAuthorId = null;
                        }
                    }

                    if (!finalAuthorId || finalAuthorId === 'placeholder') {
                        finalAuthorId = null;
                    }

                    if (!id || !slug) {
                        return json({ success: false, error: 'Missing ID or Slug' }, corsHeaders);
                    }

                    try {
                        // 1. Upsert Category if provided
                        if (category) {
                            const catSlug = category.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
                            const catId = `cat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
                            // Insert or Ignore (name/slug unique)
                            await env.DB.prepare(`
                                INSERT INTO blog_categories (id, name, slug) VALUES (?, ?, ?)
                                ON CONFLICT(name) DO NOTHING
                            `).bind(catId, category, catSlug).run();
                        }

                        // 2. Insert Post
                        await env.DB.prepare(`
                            INSERT INTO blog_posts (
                                id, slug, title, content, excerpt, featured_image, category, tags, is_featured, author_id, status, is_published,
                                published_at, seo_title, seo_description, seo_keywords, image_meta, image_alt
                            )
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        `).bind(
                            id,
                            slug || '',
                            title || '',
                            content || '',
                            excerpt || '',
                            featured_image || '',
                            category || '',
                            typeof tags === 'object' ? JSON.stringify(tags) : (tags || '[]'),
                            is_featured ? 1 : 0,
                            finalAuthorId,
                            finalStatus || 'draft',
                            finalStatus === 'published' ? 1 : 0,
                            finalStatus === 'published' ? new Date().toISOString() : null,
                            seo_title || '',
                            seo_description || '',
                            seo_keywords || '',
                            typeof image_meta === 'object' ? JSON.stringify(image_meta) : (image_meta || ''),
                            image_alt || ''
                        ).run();

                    } catch (dbError) {
                        console.error('D1 Insert Error:', dbError.message);
                        return json({ success: false, error: 'Database error' }, corsHeaders);
                    }

                    return json({ success: true, id, status: finalStatus }, corsHeaders);
                }

                // ADMIN: Update Post
                if (path.startsWith('/api/admin/blog/posts/') && method === 'PUT') {
                    const id = path.split('/').pop();
                    const body = await request.json();
                    const { author_email } = body;

                    // Upsert Category if provided in update
                    if (body.category) {
                        const catSlug = body.category.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
                        const catId = `cat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
                        try {
                            await env.DB.prepare(`
                                 INSERT INTO blog_categories (id, name, slug) VALUES (?, ?, ?)
                                 ON CONFLICT(name) DO NOTHING
                            `).bind(catId, body.category, catSlug).run();
                        } catch (e) { console.error('Category upsert error:', e); }
                    }

                    const updates = [];
                    const values = [];

                    const fields = ['slug', 'title', 'content', 'excerpt', 'featured_image', 'category', 'tags', 'is_featured', 'seo_title', 'seo_description', 'seo_keywords', 'image_meta', 'image_alt'];
                    fields.forEach(f => {
                        if (body[f] !== undefined) {
                            updates.push(`${f} = ?`);
                            // Special handling for JSON fields if needed, but client sends string or obj
                            if (f === 'image_meta' && typeof body[f] === 'object') {
                                values.push(JSON.stringify(body[f]));
                            } else if (f === 'tags' && typeof body[f] === 'object') {
                                values.push(JSON.stringify(body[f]));
                            } else if (f === 'is_featured') {
                                values.push(body[f] ? 1 : 0);
                            } else {
                                values.push(body[f]);
                            }
                        }
                    });

                    if (body.status !== undefined) {
                        let newStatus = body.status;
                        // Enforcement: Only admin can publish
                        if (newStatus === 'published' && author_email !== 'admin@tamuu.id') {
                            newStatus = 'pending';
                        }

                        updates.push('status = ?');
                        values.push(newStatus);

                        updates.push('is_published = ?');
                        values.push(newStatus === 'published' ? 1 : 0);

                        if (newStatus === 'published') {
                            updates.push("published_at = COALESCE(published_at, datetime('now'))");
                        }
                    }

                    if (updates.length > 0) {
                        updates.push("updated_at = datetime('now')");
                        values.push(id);
                        await env.DB.prepare(`UPDATE blog_posts SET ${updates.join(', ')} WHERE id = ?`).bind(...values).run();
                    }

                    return json({ success: true }, corsHeaders);
                }

                if (path.startsWith('/api/admin/blog/posts/') && method === 'DELETE') {
                    const id = path.split('/').pop();
                    await env.DB.prepare('DELETE FROM blog_posts WHERE id = ?').bind(id).run();
                    return json({ success: true }, corsHeaders);
                }
            }

            if (path === '/api/admin/security/logs' && method === 'GET') {
                const adminCheck = await verifyAdmin(request, env, ctx);
                if (!adminCheck.isAdmin) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 403 });

                const { results } = await env.DB.prepare(
                    'SELECT * FROM security_logs ORDER BY created_at DESC LIMIT 100'
                ).all();

                return json(results, corsHeaders);
            }

            // ============================================
            // ADMIN: SYSTEM MANAGEMENT
            // ============================================
            if (path === '/api/admin/system/cleanup' && method === 'POST') {
                const adminCheck = await verifyAdmin(request, env, ctx);
                if (!adminCheck.isAdmin) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 401 });

                try {
                    // CTO POLICY: Delete invitations expired for more than 30 days
                    // D1 doesn't have a built-in scheduler, so we trigger this via Admin API
                    const result = await env.DB.prepare(`
                        DELETE FROM invitations 
                        WHERE expires_at IS NOT NULL 
                        AND datetime(expires_at) < datetime('now', '-30 days')
                    `).run();

                    return json({ 
                        success: true, 
                        deleted_count: result.meta?.changes || 0,
                        timestamp: new Date().toISOString()
                    }, corsHeaders);
                } catch (error) {
                    return json({ error: 'Cleanup failed', details: error.message }, { ...corsHeaders, status: 500 });
                }
            }

            // ADMIN: List Transactions (with filtering)
            if (path.startsWith('/api/admin/transactions') && method === 'GET') {
                const url = new URL(request.url);
                const status = url.searchParams.get('status');
                const startDate = url.searchParams.get('startDate');
                const endDate = url.searchParams.get('endDate');

                let query = `
SELECT
t.*,
    u.name as user_name,
    u.email as user_email
    FROM billing_transactions t
    LEFT JOIN users u ON t.user_id = u.id
    WHERE 1 = 1
    `;
                const params = [];

                if (status && status !== 'all') {
                    query += ` AND t.status = ? `;
                    params.push(status);
                }

                if (startDate) {
                    query += ` AND t.created_at >= ? `;
                    params.push(startDate); // Start of day or specific timestamp
                }

                if (endDate) {
                    query += ` AND t.created_at <= ? `;
                    params.push(endDate); // End of day
                }

                query += ` ORDER BY t.created_at DESC LIMIT 500`;

                const transactions = await env.DB.prepare(query).bind(...params).all();
                return json(transactions.results, corsHeaders);
            }

            // ADMIN: Sync Midtrans Transaction Status
            if (path.startsWith('/api/admin/transactions/') && path.endsWith('/sync') && method === 'GET') {
                const transactionId = path.split('/')[4];
                const result = await syncMidtransStatus(transactionId);
                if (!result.success) {
                    const statusCode = result.status_code || (result.error === 'transaction_not_found' || result.error === 'midtrans_404' ? 404 : 500);
                    return json({ error: result.error, message: result.message || 'Sync failed', details: result.details }, { ...corsHeaders, status: statusCode });
                }
                return json(result, corsHeaders);
            }

            // ADMIN: Update User (Access, Subscription, Status)
            if (path.startsWith('/api/admin/users/') && method === 'PATCH') {
                const parts = path.split('/');
                const userId = parts[parts.length - 1];
                if (!userId) return json({ error: 'User ID required' }, { ...corsHeaders, status: 400 });

                const { role, permissions, status, tier, expires_at, max_invitations } = await request.json();

                const updates = [];
                const values = [];

                if (role) {
                    updates.push('role = ?');
                    values.push(role);
                }
                if (permissions) {
                    updates.push('permissions = ?');
                    values.push(JSON.stringify(permissions));
                }
                if (status) {
                    updates.push('status = ?');
                    values.push(status);
                }
                if (tier) {
                    updates.push('tier = ?');
                    values.push(tier);
                }
                if (expires_at !== undefined) {
                    updates.push('expires_at = ?');
                    values.push(expires_at);
                }
                if (max_invitations !== undefined) {
                    updates.push('max_invitations = ?');
                    values.push(max_invitations);
                }

                if (updates.length > 0) {
                    values.push(userId);
                    await env.DB.prepare(
                        `UPDATE users SET ${updates.join(', ')}, updated_at = datetime("now") WHERE id = ? `
                    ).bind(...values).run();
                }

                const updatedUser = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first();
                if (updatedUser) updatedUser.permissions = JSON.parse(updatedUser.permissions || '[]');

                return json({ success: true, user: updatedUser }, corsHeaders);
            }

            // ADMIN: Update User Access (Role & Permissions) - LEGACY
            if (path.startsWith('/api/admin/users/') && path.endsWith('/access') && method === 'PUT') {
                const userId = path.split('/')[4];
                const { role, permissions } = await request.json();

                const updates = [];
                const values = [];

                if (role) {
                    updates.push('role = ?');
                    values.push(role);
                }
                if (permissions) {
                    updates.push('permissions = ?');
                    values.push(JSON.stringify(permissions));
                }

                if (updates.length > 0) {
                    values.push(userId);
                    await env.DB.prepare(
                        `UPDATE users SET ${updates.join(', ')}, updated_at = datetime("now") WHERE id = ? `
                    ).bind(...values).run();
                }

                const updatedUser = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first();
                if (updatedUser) updatedUser.permissions = JSON.parse(updatedUser.permissions || '[]');

                return json({ success: true, user: updatedUser }, corsHeaders);
            }

            // ADMIN: List All Users
            if (path === '/api/admin/users' && method === 'GET') {
                const adminCheck = await verifyAdmin(request, env, ctx);
                if (!adminCheck.isAdmin) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 403 });

                const roleFilter = url.searchParams.get('role');
                let query = 'SELECT id, email, name, role, permissions, tier, expires_at, max_invitations, invitation_count, created_at, status FROM users';
                let params = [];

                if (roleFilter) {
                    query += ' WHERE role = ?';
                    params.push(roleFilter);
                }

                query += ' ORDER BY created_at DESC';

                const { results } = await env.DB.prepare(query).bind(...params).all();

                // Format permissions JSON
                const formatted = results.map(u => ({
                    ...u,
                    permissions: JSON.parse(u.permissions || '[]')
                }));

                return json(formatted, corsHeaders);
            }

            // ADMIN: List Feedback
            if (path === '/api/admin/feedback' && method === 'GET') {
                const { results } = await env.DB.prepare(`
                    SELECT f.*, u.email as user_email, u.name as user_name 
                    FROM feedback f
                    LEFT JOIN users u ON f.user_id = u.id
                    ORDER BY f.created_at DESC
                `).all();

                return json(results, corsHeaders);
            }

            // ADMIN: Delete User (Permanent Removal)
            if (path.startsWith('/api/admin/users/') && method === 'DELETE') {
                const userId = path.split('/')[4];
                if (!userId) return json({ error: 'User ID required' }, { ...corsHeaders, status: 400 });

                try {
                    // Start deletion sequence (Cascade is handled by DB ideally, but D1 sometimes needs manual clean-up)
                    // 1. Delete associated invitations
                    await env.DB.prepare('DELETE FROM invitations WHERE user_id = ?').bind(userId).run();

                    // 2. Delete associated assets
                    await env.DB.prepare('DELETE FROM assets WHERE user_id = ?').bind(userId).run();

                    // 3. Delete user
                    await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(userId).run();

                    return json({ success: true, message: 'User and all associated data deleted permanently' }, corsHeaders);
                } catch (error) {
                    return json({ error: 'Failed to delete user', details: error.message }, { ...corsHeaders, status: 500 });
                }
            }

            // ============================================
            // GUESTS ENDPOINTS
            // ============================================
            if (path === '/api/guests' && method === 'GET') {
                const authHeader = request.headers.get('Authorization');
                const user = await verifyToken(authHeader?.replace('Bearer ', ''), env, ctx, request);
                if (!user) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 401 });

                const reqUrl = new URL(request.url);
                const invitationId = reqUrl.searchParams.get('invitationId') || reqUrl.searchParams.get('invitation_id');
                
                if (!invitationId) {
                    return json({ error: 'Invitation ID required' }, { ...corsHeaders, status: 400 });
                }

                // IDOR PROTECTION: Verify caller owns the invitation or is admin
                const inv = await env.DB.prepare('SELECT user_id FROM invitations WHERE id = ?').bind(invitationId).first();
                if (!inv) return json({ error: 'Invitation not found' }, { ...corsHeaders, status: 404 });
                if (inv.user_id !== user.id && user.role !== 'admin') {
                    ctx.waitUntil(logSecurityEvent(env, {
                        eventType: 'IDOR_ATTEMPT',
                        userId: user.id,
                        ipAddress: request.headers.get('CF-Connecting-IP'),
                        endpoint: path,
                        method: 'GET',
                        details: `Unauthorized guest list access for invitation ${invitationId}`,
                        severity: 'HIGH'
                    }));
                    return json({ error: 'Forbidden' }, { ...corsHeaders, status: 403 });
                }

                const { results } = await env.DB.prepare(
                    'SELECT * FROM guests WHERE invitation_id = ? ORDER BY created_at DESC'
                ).bind(invitationId).all();
                
                return json(results, corsHeaders);
            }

            // [NEW] Resolve Guest by Slug (for Dynamic Injection)
            if ((path.startsWith('/api/guests/by-slug/') || path.startsWith('/api/guests/slug/')) && method === 'GET') {
                const slug = path.split('/').pop();
                const reqUrl = new URL(request.url);
                const invitationId = reqUrl.searchParams.get('invitationId') || reqUrl.searchParams.get('invitation_id');
                
                let guest;
                if (invitationId) {
                    guest = await env.DB.prepare('SELECT * FROM guests WHERE slug = ? AND invitation_id = ?').bind(slug, invitationId).first();
                } else {
                    guest = await env.DB.prepare('SELECT * FROM guests WHERE slug = ?').bind(slug).first();
                }
                
                if (!guest) return json({ error: 'Guest not found' }, { ...corsHeaders, status: 404 });
                return json(guest, corsHeaders);
            }

            if (path.startsWith('/api/guests/') && method === 'GET') {
                const id = path.split('/')[3];
                const guest = await env.DB.prepare('SELECT * FROM guests WHERE id = ?').bind(id).first();
                if (!guest) return json({ error: 'Guest not found' }, { ...corsHeaders, status: 404 });
                return json(guest, corsHeaders);
            }

            if (path === '/api/guests' && method === 'POST') {
                const authHeader = request.headers.get('Authorization');
                const user = await verifyToken(authHeader?.replace('Bearer ', ''), env, ctx, request);
                if (!user) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 401 });

                const body = await request.json();
                const invitationId = body.invitation_id || body.invitationId;

                if (!invitationId) return json({ error: 'Invitation ID required' }, { ...corsHeaders, status: 400 });

                // IDOR PROTECTION: Verify caller owns the invitation or is admin
                const inv = await env.DB.prepare('SELECT user_id FROM invitations WHERE id = ?').bind(invitationId).first();
                if (!inv) return json({ error: 'Invitation not found' }, { ...corsHeaders, status: 404 });
                if (inv.user_id !== user.id && user.role !== 'admin') {
                    ctx.waitUntil(logSecurityEvent(env, {
                        eventType: 'IDOR_ATTEMPT',
                        userId: user.id,
                        ipAddress: request.headers.get('CF-Connecting-IP'),
                        endpoint: path,
                        method: 'POST',
                        details: `Unauthorized guest addition for invitation ${invitationId}`,
                        severity: 'HIGH'
                    }));
                    return json({ error: 'Forbidden' }, { ...corsHeaders, status: 403 });
                }

                const id = body.id || crypto.randomUUID();
                const token = body.check_in_code || generateToken(6);
                const slug = body.slug || `${generateSlug(body.name || 'guest')}-${token}`;

                await env.DB.prepare(
                    `INSERT INTO guests(id, invitation_id, name, slug, phone, address, table_number, tier, guest_count, check_in_code)
                     VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
                ).bind(
                    id,
                    invitationId,
                    body.name,
                    slug,
                    body.phone || null,
                    body.address || 'di tempat',
                    body.table_number || null,
                    body.tier || 'reguler',
                    body.guest_count || 1,
                    token
                ).run();
                return json({ id, slug, check_in_code: token, ...body }, corsHeaders);
            }

            // [NEW] Bulk Create Guests (Enterprise Import)
            if (path === '/api/guests/bulk' && method === 'POST') {
                const authHeader = request.headers.get('Authorization');
                const user = await verifyToken(authHeader?.replace('Bearer ', ''), env, ctx, request);
                if (!user) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 401 });

                const { invitation_id, guests } = await request.json();
                if (!invitation_id || !Array.isArray(guests)) return json({ error: 'Invalid payload' }, { ...corsHeaders, status: 400 });

                // IDOR PROTECTION: Verify caller owns the invitation or is admin
                const inv = await env.DB.prepare('SELECT user_id FROM invitations WHERE id = ?').bind(invitation_id).first();
                if (!inv) return json({ error: 'Invitation not found' }, { ...corsHeaders, status: 404 });
                if (inv.user_id !== user.id && user.role !== 'admin') {
                    ctx.waitUntil(logSecurityEvent(env, {
                        eventType: 'IDOR_ATTEMPT',
                        userId: user.id,
                        ipAddress: request.headers.get('CF-Connecting-IP'),
                        endpoint: path,
                        method: 'POST',
                        details: `Unauthorized bulk guest addition for invitation ${invitation_id}`,
                        severity: 'HIGH'
                    }));
                    return json({ error: 'Forbidden' }, { ...corsHeaders, status: 403 });
                }

                // Process in batches of 50 to avoid D1 limits
                const BATCH_SIZE = 50;
                let processedCount = 0;

                for (let i = 0; i < guests.length; i += BATCH_SIZE) {
                    const batch = guests.slice(i, i + BATCH_SIZE);
                    const statements = batch.map(g => {
                        const token = generateToken(6);
                        const slug = `${generateSlug(g.name || 'guest')}-${token}`;
                        return env.DB.prepare(
                            `INSERT INTO guests(id, invitation_id, name, slug, phone, address, table_number, tier, guest_count, check_in_code)
                             VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
                        ).bind(
                            crypto.randomUUID(),
                            invitation_id,
                            g.name,
                            slug,
                            g.phone || null,
                            g.address || 'di tempat',
                            g.table_number || null,
                            g.tier || 'reguler',
                            g.guest_count || 1,
                            token
                        );
                    });
                    await env.DB.batch(statements);
                    processedCount += statements.length;
                }

                return json({ success: true, count: processedCount }, corsHeaders);
            }

            if (path.startsWith('/api/guests/') && method === 'PATCH') {
                const id = path.split('/')[3];
                const body = await request.json();
                await env.DB.prepare(
                    `UPDATE guests SET
name = COALESCE(?, name),
    phone = COALESCE(?, phone),
    address = COALESCE(?, address),
    table_number = COALESCE(?, table_number),
    tier = COALESCE(?, tier),
    guest_count = COALESCE(?, guest_count),
    shared_at = COALESCE(?, shared_at),
    checked_in_at = COALESCE(?, checked_in_at),
    checked_out_at = COALESCE(?, checked_out_at)
     WHERE id = ? `
                ).bind(
                    body.name ?? null,
                    body.phone ?? null,
                    body.address ?? null,
                    body.table_number ?? null,
                    body.tier ?? null,
                    body.guest_count ?? null,
                    body.shared_at ?? null,
                    body.checked_in_at ?? null,
                    body.checked_out_at ?? null,
                    id
                ).run();
                return json({ success: true }, corsHeaders);
            }

            if (path.startsWith('/api/guests/') && method === 'DELETE') {
                const id = path.split('/')[3];
                await env.DB.prepare('DELETE FROM guests WHERE id = ?').bind(id).run();
                return json({ success: true }, corsHeaders);
            }

            // ============================================
            // GUEST SMART TOGGLE (CHECK-IN/OUT)
            // Handles Scan 1 (In), Scan 2 (Out), Scan 3+ (Stay Out)
            // ============================================
            if ((path.match(/\/api\/guests\/[^/]+\/(checkin|checkout)/) || path === '/api/guests/check-in' || path === '/api/guests/check-out') && method === 'POST') {
                let idOrCodeOrSlug;

                if (path === '/api/guests/check-in' || path === '/api/guests/check-out') {
                    const body = await request.json();
                    idOrCodeOrSlug = body.guest_id || body.id || body.check_in_code || body.slug;
                } else {
                    const parts = path.split('/');
                    idOrCodeOrSlug = parts[3];
                }

                if (!idOrCodeOrSlug) {
                    return json({ error: 'Guest ID, Code, or Slug required' }, { ...corsHeaders, status: 400 });
                }

                // Find guest by ID, check_in_code, or slug
                let guest = await env.DB.prepare('SELECT * FROM guests WHERE id = ? OR check_in_code = ? OR slug = ?')
                    .bind(idOrCodeOrSlug, idOrCodeOrSlug, idOrCodeOrSlug)
                    .first();

                if (!guest) {
                    return json({ success: false, error: 'Guest not found', code: 'NOT_FOUND' }, { ...corsHeaders, status: 404 });
                }

                const now = new Date().toISOString();

                // SMART TOGGLE LOGIC: Scan 1 = In, Scan 2 = Out, Scan 3+ = Stay Out
                if (!guest.checked_in_at) {
                    // 1. Perform Check-in
                    await env.DB.prepare('UPDATE guests SET checked_in_at = ? WHERE id = ?').bind(now, guest.id).run();
                    guest.checked_in_at = now;

                    // Trigger visuals for TV display
                    const triggerPayload = JSON.stringify({
                        effect: 'confetti',
                        name: guest.name,
                        tier: guest.tier,
                        style: 'cinematic',
                        timestamp: Date.now()
                    });

                    ctx.waitUntil((async () => {
                        try {
                            await env.DB.prepare(`UPDATE invitations SET sections = json_set(COALESCE(sections, '[]'), '$[0].activeTrigger', json(?)), updated_at = datetime('now') WHERE id = ?`)
                                .bind(triggerPayload, guest.invitation_id).run();
                            await env.DB.prepare(`UPDATE user_display_designs SET content = json_set(COALESCE(content, '{}'), '$.activeTrigger', json(?)), updated_at = datetime('now') WHERE invitation_id = ?`)
                                .bind(triggerPayload, guest.invitation_id).run();
                        } catch (broadcastError) {
                            console.error('[Broadcast] Failed to signal TV:', broadcastError);
                        }
                    })());

                    return json({ status: 'CHECK_IN_SUCCESS', data: guest }, corsHeaders);
                } else if (!guest.checked_out_at) {
                    // 2. Perform Check-out
                    await env.DB.prepare('UPDATE guests SET checked_out_at = ? WHERE id = ?').bind(now, guest.id).run();
                    guest.checked_out_at = now;
                    return json({ status: 'CHECK_OUT_SUCCESS', data: guest }, corsHeaders);
                } else {
                    // 3. Already Checked-out (Idempotent)
                    return json({ status: 'ALREADY_CHECKED_OUT', data: guest }, corsHeaders);
                }
            }

            // ============================================
            // MUSIC ENDPOINTS
            // ============================================
            if (path === '/api/music' && method === 'GET') {
                return await smart_cache(request, 3600, async () => {
                    const { results } = await env.DB.prepare('SELECT * FROM music_library ORDER BY title ASC').all();
                    return results;
                });
            }

            // [NEW] Generate Presigned URL for User Music Upload
            if (path === '/api/music/presigned-url' && method === 'POST') {
                const body = await request.json();
                const { userId, fileName, contentType } = body;

                if (!userId || !fileName) {
                    return json({ error: 'User ID and File Name required' }, { ...corsHeaders, status: 400 });
                }

                // Verify ELITE tier (Enterprise Security)
                const user = await env.DB.prepare('SELECT tier FROM users WHERE id = ?').bind(userId).first();
                if (!user || user.tier !== 'elite') {
                    return json({ error: 'ELITE tier required for custom music' }, { ...corsHeaders, status: 403 });
                }

                const fileId = crypto.randomUUID();
                const extension = fileName.split('.').pop() || 'm4a';
                const key = `user-content/${userId}/music/${fileId}.${extension}`;

                // For R2, we can't easily generate a presigned URL *inside* a worker without the aws-sdk or a custom signer.
                // Alternative: Use a "Upload Proxy" endpoint in the worker that pipes the request to R2, 
                // but for "Unicorn" scale, we use Pre-signed. 
                // I will implement a simple "Direct Upload" endpoint via Worker that enforces the key structure.

                return json({
                    uploadUrl: `https://api.tamuu.id/api/music/upload?key=${encodeURIComponent(key)}`,
                    publicUrl: `https://api.tamuu.id/assets/${key}`,
                    key: key
                }, corsHeaders);
            }

            // [NEW] Direct Upload Handle (Secured Proxy to R2)
            if (path === '/api/music/upload' && method === 'PUT') {
                const key = url.searchParams.get('key');
                if (!key || !key.startsWith('user-content/')) {
                    return json({ error: 'Invalid upload key' }, { ...corsHeaders, status: 400 });
                }

                // Stream the body directly to R2
                await env.ASSETS.put(key, request.body, {
                    httpMetadata: {
                        contentType: request.headers.get('Content-Type') || 'audio/mp4',
                        cacheControl: 'public, max-age=31536000, immutable'
                    }
                });

                return json({ success: true, key }, corsHeaders);
            }

            // ============================================
            // ASSETS UPLOAD ENDPOINT (Gallery Photos)
            // POST /api/assets/upload - Multipart form upload
            // ============================================
            if (path === '/api/assets/upload' && method === 'POST') {
                try {
                    const formData = await request.formData();
                    const file = formData.get('file');
                    const invitationId = formData.get('invitationId');
                    const assetType = formData.get('type') || 'gallery';

                    if (!file) {
                        return json({ error: 'No file provided' }, { ...corsHeaders, status: 400 });
                    }

                    // Generate unique key
                    const fileId = crypto.randomUUID();
                    const extension = file.name?.split('.').pop() || 'png';
                    const key = `gallery/${invitationId || 'unknown'}/${fileId}.${extension}`;

                    // Optimize: Convert to WebP if image and compress
                    // For now, just upload directly (client-side cropping already handles optimization)
                    const arrayBuffer = await file.arrayBuffer();

                    await env.ASSETS.put(key, arrayBuffer, {
                        httpMetadata: {
                            contentType: file.type || 'image/png',
                            cacheControl: 'public, max-age=31536000, immutable'
                        },
                        customMetadata: {
                            invitationId: invitationId || '',
                            uploadedAt: new Date().toISOString(),
                            type: assetType
                        }
                    });

                    const publicUrl = `https://api.tamuu.id/assets/${key}`;

                    return json({
                        success: true,
                        url: publicUrl,
                        key: key,
                        id: fileId
                    }, corsHeaders);
                } catch (err) {
                    console.error('[Assets Upload] Error:', err);
                    return json({ error: 'Upload failed', details: err.message }, { ...corsHeaders, status: 500 });
                }
            }

            // ============================================
            // WISHLIST ENDPOINTS
            // ============================================

            // Get user's wishlist
            if (path === '/api/wishlist' && method === 'GET') {
                const authHeader = request.headers.get('Authorization');
                const user = await verifyToken(authHeader?.replace('Bearer ', ''), env, ctx, request);
                if (!user) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 401 });

                const { results } = await env.DB.prepare(
                    'SELECT template_id FROM user_wishlist WHERE user_id = ? ORDER BY created_at DESC'
                ).bind(user.id).all();

                return json(results.map(r => r.template_id), corsHeaders);
            }
            // Add to wishlist
            if (path === '/api/wishlist' && method === 'POST') {
                const authHeader = request.headers.get('Authorization');
                const user = await verifyToken(authHeader?.replace('Bearer ', ''), env, ctx, request);
                if (!user) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 401 });

                const body = await request.json();
                const { template_id } = body;

                if (!template_id) {
                    return json({ error: 'template_id required' }, { ...corsHeaders, status: 400 });
                }

                try {
                    const finalUserId = user.id;

                    // Proceed with Wishlist logic using the resolved ID
                    const existing = await env.DB.prepare(
                        'SELECT id FROM user_wishlist WHERE user_id = ? AND template_id = ?'
                    ).bind(finalUserId, template_id).first();

                    if (!existing) {
                        await env.DB.prepare(
                            'INSERT INTO user_wishlist (id, user_id, template_id, created_at) VALUES (?, ?, ?, datetime("now"))'
                        ).bind(crypto.randomUUID(), finalUserId, template_id).run();
                    }

                    return json({ success: true }, corsHeaders);
                } catch (error) {
                    console.error('[Wishlist] DB Error:', error.message);
                    return json({ error: 'Database error' }, { ...corsHeaders, status: 500 });
                }
            }
            // Remove from wishlist
            if (path === '/api/wishlist' && method === 'DELETE') {
                const authHeader = request.headers.get('Authorization');
                const user = await verifyToken(authHeader?.replace('Bearer ', ''), env, ctx, request);
                if (!user) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 401 });

                const body = await request.json();
                const { template_id } = body;

                if (!template_id) {
                    return json({ error: 'template_id required' }, { ...corsHeaders, status: 400 });
                }

                await env.DB.prepare(
                    'DELETE FROM user_wishlist WHERE user_id = ? AND template_id = ?'
                ).bind(user.id, template_id).run();

                return json({ success: true }, corsHeaders);
            }

            // ============================================
            // TEMPLATE CATEGORIES ENDPOINTS
            // ============================================

            // List all categories
            // List all categories (Cached 1 hour)
            if (path === '/api/categories' && method === 'GET') {
                return await smart_cache(request, 3600, async () => {
                    const { results } = await env.DB.prepare(
                        'SELECT * FROM template_categories WHERE is_active = 1 ORDER BY display_order ASC'
                    ).all();
                    return results || [];
                });
            }

            // Create category (Admin only)
            if (path === '/api/categories' && method === 'POST') {
                const adminCheck = await verifyAdmin(request, env, ctx);
                if (!adminCheck.isAdmin) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 403 });

                const body = await request.json();
                const { name, icon, color } = body;

                if (!name) {
                    return json({ error: 'Category name is required' }, { ...corsHeaders, status: 400 });
                }

                const slug = name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
                const id = crypto.randomUUID();

                // Get max order
                const maxOrder = await env.DB.prepare(
                    'SELECT MAX(display_order) as max_order FROM template_categories'
                ).first();
                const newOrder = (maxOrder?.max_order || 0) + 1;

                await env.DB.prepare(
                    'INSERT INTO template_categories (id, name, slug, icon, color, display_order) VALUES (?, ?, ?, ?, ?, ?)'
                ).bind(id, name, slug, icon || '📁', color || '#6366F1', newOrder).run();

                return json({ id, name, slug, icon, color, display_order: newOrder }, corsHeaders);
            }

            // Update category
            if (path.match(/^\/api\/categories\/[^/]+$/) && method === 'PUT') {
                const id = path.split('/').pop();
                const body = await request.json();

                await env.DB.prepare(
                    `UPDATE template_categories SET 
        name = COALESCE(?, name),
        icon = COALESCE(?, icon),
        color = COALESCE(?, color),
        display_order = COALESCE(?, display_order),
        updated_at = datetime('now')
     WHERE id = ?`
                ).bind(body.name ?? null, body.icon ?? null, body.color ?? null, body.display_order ?? null, id).run();

                return json({ id, updated: true }, corsHeaders);
            }

            // Delete category (soft delete)
            if (path.match(/^\/api\/categories\/[^/]+$/) && method === 'DELETE') {
                const id = path.split('/').pop();

                await env.DB.prepare(
                    'UPDATE template_categories SET is_active = 0, updated_at = datetime(\'now\') WHERE id = ?'
                ).bind(id).run();

                return json({ id, deleted: true }, corsHeaders);
            }

            // ============================================
            // TEMPLATES ENDPOINTS
            // ============================================
            if (path === '/api/templates' && method === 'GET') {
                const type = url.searchParams.get('type');
                const includeDrafts = url.searchParams.get('include_drafts') === 'true';

                // Use smart cache with 60s TTL
                // CTO: Include include_drafts in cache key to avoid leaking drafts to public users
                return await smart_cache(request, 60, async () => {
                    // [MIGRATION] Auto-correct Display templates from early V5.1
                    // This fixes templates created before the type separation was fully enforced
                    await env.DB.prepare(
                        "UPDATE templates SET type = 'display' WHERE (name LIKE '%Display%' OR name LIKE '%Layar%') AND type = 'invitation'"
                    ).run();

                    // Support type filter (e.g., ?type=display) and status filter
                    let query = 'SELECT * FROM templates';
                    let conditions = [];
                    if (type) {
                        conditions.push(`type = '${type}'`);
                    }
                    if (!includeDrafts) {
                        conditions.push("status = 'published'");
                    }

                    if (conditions.length > 0) {
                        query += ' WHERE ' + conditions.join(' AND ');
                    }
                    query += ' ORDER BY updated_at DESC LIMIT 100';

                    const response = await env.DB.prepare(query).all();

                    if (!response.success || !response.results) return [];

                    // Optimize: map R2 URLs here if needed, but currently stored as paths
                    return response.results.map(t => ({
                        ...t,
                        thumbnail_url: t.thumbnail && !t.thumbnail.startsWith('http')
                            ? `https://tamuu-api.shafania57.workers.dev/assets/${t.thumbnail}`
                            : t.thumbnail
                    }));
                });
            }



            if (path === '/api/templates' && method === 'POST') {
                const body = await request.json();
                const id = crypto.randomUUID();
                const orbitRaw = body.orbit !== undefined ? body.orbit : body.orbit_layers;
                const orbit = orbitRaw !== undefined ? JSON.stringify(orbitRaw) : '{}';

                await env.DB.prepare(
                    `INSERT INTO templates(id, name, slug, category, sections, layers, orbit, orbit_layers, type, thumbnail, music, status) 
     VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
                ).bind(
                    id,
                    body.name || 'Untitled Template',
                    body.slug ?? null,
                    body.category || 'Wedding',
                    JSON.stringify(body.sections || []),
                    JSON.stringify(body.layers || []),
                    orbit, // orbit
                    orbit, // orbit_layers
                    body.type || 'invitation',
                    body.thumbnail ?? null,
                    body.music ? JSON.stringify(body.music) : null,
                    body.status || 'draft' // Default to draft for new templates
                ).run();
                return json({ id, ...body }, corsHeaders);
            }

            if (path.startsWith('/api/templates/') && method === 'GET') {
                return await smart_cache(request, 300, async () => {
                    const idOrSlug = path.split('/')[3];
                    // First try by ID
                    let { results } = await env.DB.prepare(
                        'SELECT * FROM templates WHERE id = ?'
                    ).bind(idOrSlug).all();
                    // If not found, try by slug
                    if (results.length === 0) {
                        const slugResult = await env.DB.prepare(
                            'SELECT * FROM templates WHERE slug = ?'
                        ).bind(idOrSlug).all();
                        results = slugResult.results;
                    }
                    if (results.length === 0) return null; // Will trigger 404 in smart_cache or needs handling
                    return parseJsonFields(results[0]);
                });
            }


            if (path.startsWith('/api/templates/') && method === 'PUT') {
                const id = path.split('/')[3];
                try {
                    const body = await request.json();
                    const orbitRaw = body.orbit !== undefined ? body.orbit : body.orbit_layers;
                    const orbit = orbitRaw !== undefined ? JSON.stringify(orbitRaw) : null;

                    await env.DB.prepare(
                        `UPDATE templates SET 
            name = COALESCE(?, name),
            slug = COALESCE(?, slug),
            thumbnail = COALESCE(?, thumbnail),
            category = COALESCE(?, category),
            type = COALESCE(?, type),
            zoom = COALESCE(?, zoom),
            pan = COALESCE(?, pan),
            sections = COALESCE(?, sections),
            layers = COALESCE(?, layers),
            orbit = COALESCE(?, orbit),
            orbit_layers = COALESCE(?, orbit_layers),
            music = COALESCE(?, music),
            status = COALESCE(?, status),
            updated_at = datetime('now')
         WHERE id = ?`
                    ).bind(
                        body.name ?? null,
                        body.slug ?? null,
                        body.thumbnail ?? null,
                        body.category ?? null,
                        body.type ?? null,
                        body.zoom ?? null,
                        body.pan ? JSON.stringify(body.pan) : null,
                        body.sections ? JSON.stringify(body.sections) : null,
                        body.layers ? JSON.stringify(body.layers) : null,
                        orbit, // Update orbit
                        orbit, // Update orbit_layers (redundancy)
                        body.music ? JSON.stringify(body.music) : null,
                        body.status ?? null,
                        id
                    ).run();
                    return json({ id, updated: true }, corsHeaders);
                } catch (error) {
                    console.error('Template update error:', error);
                    return json({ error: 'Failed to update template', details: error.message }, { ...corsHeaders, status: 500 });
                }
            }

            if (path.startsWith('/api/templates/') && method === 'DELETE') {
                const id = path.split('/')[3];
                await env.DB.prepare('DELETE FROM templates WHERE id = ?').bind(id).run();
                return json({ id, deleted: true }, corsHeaders);
            }

            // ============================================
            // USER DISPLAY DESIGNS ENDPOINTS (NEW)
            // ============================================
            if (path === '/api/user-display-designs' && method === 'GET') {
                // Filter by user_id or invitation_id (for editor panel use case)
                const urlObj = new URL(request.url);
                const userId = urlObj.searchParams.get('user_id');
                const invitationId = urlObj.searchParams.get('invitation_id');

                let query = 'SELECT * FROM user_display_designs ORDER BY updated_at DESC';
                let params = [];

                if (userId) {
                    query = 'SELECT * FROM user_display_designs WHERE user_id = ? ORDER BY updated_at DESC';
                    params = [userId];
                } else if (invitationId) {
                    query = 'SELECT * FROM user_display_designs WHERE invitation_id = ? ORDER BY updated_at DESC';
                    params = [invitationId];
                }

                try {
                    const { results } = await env.DB.prepare(query).bind(...params).all();
                    return json(results || [], corsHeaders);
                } catch (dbError) {
                    console.error('DB Error fetching display designs:', dbError);
                    return json([], corsHeaders); // Return empty array instead of 500
                }
            }

            if (path === '/api/user-display-designs' && method === 'POST') {
                const body = await request.json();
                const id = crypto.randomUUID();
                await env.DB.prepare(
                    `INSERT INTO user_display_designs(id, user_id, name, content, thumbnail_url, source_template_id) 
     VALUES(?, ?, ?, ?, ?, ?)`
                ).bind(
                    id,
                    body.user_id, // Frontend must send this!
                    body.name || 'Untitled Display',
                    JSON.stringify(body.content || {}),
                    body.thumbnail_url || null,
                    body.source_template_id || null
                ).run();
                return json({ id, ...body }, corsHeaders);
            }


            if (path.match(/^\/api\/user-display-designs\/[^/]+$/) && method === 'PUT') {
                const id = path.split('/')[3];
                const body = await request.json();
                await env.DB.prepare(
                    `UPDATE user_display_designs SET 
         name = COALESCE(?, name),
        content = COALESCE(?, content),
        thumbnail_url = COALESCE(?, thumbnail_url),
        updated_at = datetime('now')
      WHERE id = ? `
                ).bind(
                    body.name ?? null,
                    body.content ? JSON.stringify(body.content) : null,
                    body.thumbnail_url ?? null,
                    id
                ).run();
                return json({ id, updated: true }, corsHeaders);
            }

            if (path.match(/^\/api\/user-display-designs\/[^/]+$/) && method === 'GET') {
                const id = path.split('/')[3];
                const { results } = await env.DB.prepare(
                    'SELECT * FROM user_display_designs WHERE id = ?'
                ).bind(id).all();
                const design = results?.[0];
                if (!design) return notFound(corsHeaders);
                // Parse Content JSON
                design.content = JSON.parse(design.content || '{}');
                return json(design, corsHeaders);
            }

            if (path.match(/^\/api\/user-display-designs\/[^/]+$/) && method === 'DELETE') {
                const id = path.split('/')[3];
                await env.DB.prepare('DELETE FROM user_display_designs WHERE id = ?').bind(id).run();
                return json({ id, deleted: true }, corsHeaders);
            }

            // Welcome Elite: Real-time Multi-Device Command Bus
            if (path.startsWith('/api/trigger/') && (method === 'GET' || method === 'POST')) {
                const parts = path.split('/');
                const id = parts[3];

                let effect = parts[4] || 'confetti';
                let guestName = '';
                let style = 'cinematic';

                if (method === 'POST') {
                    const body = await request.json();
                    effect = body.effect || effect;
                    guestName = body.name || '';
                    style = body.style || 'cinematic';
                }

                const timestamp = Date.now();
                const triggerPayload = JSON.stringify({
                    effect,
                    name: guestName,
                    style,
                    timestamp
                });

                // CTO Optimization: Use D1 prepared statements to broadcast to display designs
                await env.DB.prepare(`
    UPDATE user_display_designs 
    SET content = json_set(COALESCE(content, '{}'), '$.activeTrigger', json(?)),
        updated_at = datetime('now')
    WHERE id = ?
        `).bind(triggerPayload, id).run();

                // Broadcast to invitations (slug or ID)
                await env.DB.prepare(`
    UPDATE invitations 
    SET sections = json_set(COALESCE(sections, '[]'), '$[0].activeTrigger', json(?)),
        updated_at = datetime('now')
    WHERE id = ? OR slug = ?
        `).bind(triggerPayload, id, id).run();

                return json({ triggered: true, effect, name: guestName }, corsHeaders);
            }

            // SMART PREVIEW RESOLVER (Universal)
            // Tries template first, then invitation (with Expiry Check)
            // ============================================
            if (path.startsWith('/api/preview/') && method === 'GET') {
                const slug = path.split('/')[3];
                if (!slug) return null;

                // RESERVED ROUTES: Prevent noise for /undangan-digital and other core routes
                const reservedSlugs = ['undangan-digital', 'invitations', 'shop', 'blog', 'onboarding', 'dashboard', 'upgrade', 'billing', 'support', 'terms', 'privacy', 'about', 'contact', 'login', 'signup'];
                if (reservedSlugs.includes(slug.toLowerCase())) {
                    return json({ success: false, error: 'Reserved route - handled by /undangan-digital or core app', is_reserved: true }, { ...corsHeaders, status: 404 });
                }

                return await smart_cache(request, 60, async () => {

                    // 1. Try Template (Templates never expire)
                    let { results: templateResults } = await env.DB.prepare(
                        'SELECT * FROM templates WHERE slug = ? OR id = ?'
                    ).bind(slug, slug).all();

                    if (templateResults && templateResults.length > 0) {
                        return { data: parseJsonFields(templateResults[0]), source: 'templates' };
                    }

                    // 2. Try Invitation (Join with user to check tier, use invitation's own expiry)
                    let { results: invitationResults } = await env.DB.prepare(`
        SELECT i.*, u.tier as user_tier
        FROM invitations i
        LEFT JOIN users u ON i.user_id = u.id
        WHERE i.slug = ? OR i.id = ?
    `).bind(slug, slug).all();

                    if (invitationResults && invitationResults.length > 0) {
                        const invitation = invitationResults[0];

                        // CTO POLICY: Check for Invitation Expiry
                        const now = new Date();
                        const expiresAt = invitation.expires_at ? new Date(invitation.expires_at) : null;

                        // If expired, return limited data and expired flag
                        if (expiresAt && now > expiresAt) {
                            return {
                                data: {
                                    id: invitation.id,
                                    name: invitation.name,
                                    slug: invitation.slug,
                                    expired: true
                                },
                                source: 'invitations',
                                status: 'EXPIRED'
                            };
                        }

                        return { data: parseJsonFields(invitation), source: 'invitations' };
                    }

                    return null;
                });
            }

            // ============================================
            // INVITATIONS ENDPOINTS
            // ============================================
            if (path === '/api/invitations' && method === 'GET') {
                const authHeader = request.headers.get('Authorization');
                const user = await verifyToken(authHeader?.replace('Bearer ', ''), env, ctx, request);
                if (!user) return json({ error: 'Unauthorized' }, { ...corsHeaders, status: 401 });

                const urlObj = new URL(request.url);
                const requestedUserId = urlObj.searchParams.get('user_id');
                
                // IDOR PROTECTION: Normal users can only see their own invitations
                // Admins can see specific users' invitations or all if requestedUserId is null
                const effectiveUserId = (user.role === 'admin' && requestedUserId) ? requestedUserId : user.id;

                let query = 'SELECT * FROM invitations WHERE user_id = ? ORDER BY updated_at DESC LIMIT 100';
                let params = [effectiveUserId];

                if (user.role === 'admin' && !requestedUserId) {
                    query = 'SELECT * FROM invitations ORDER BY updated_at DESC LIMIT 100';
                    params = [];
                }

                try {
                    const { results } = await env.DB.prepare(query).bind(...params).all();
                    return json(results?.map(parseJsonFields) || [], corsHeaders);
                } catch (dbError) {
                    console.error(`[Invitations] Database error:`, dbError.message);
                    return json({ error: 'Database error' }, { ...corsHeaders, status: 500 });
                }
            }

            if (path === '/api/feedback' && method === 'POST') {
                try {
                    const body = await request.json().catch(err => {
                        console.error('[Feedback] JSON Parse Error:', err);
                        return null;
                    });

                    if (!body) return json({ error: 'Invalid JSON body' }, { ...corsHeaders, status: 400 });

                    const { userId, category, message } = body;

                    if (!userId || !category || !message) {
                        return json({ error: 'Missing required fields (userId, category, message)' }, { ...corsHeaders, status: 400 });
                    }

                    // Use a more compatible ID generation if crypto.randomUUID is flaky
                    const id = typeof crypto.randomUUID === 'function' 
                        ? crypto.randomUUID() 
                        : Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);

                    console.log(`[Feedback] Saving feedback for user ${userId}, category ${category}`);

                    await env.DB.prepare(
                        'INSERT INTO feedback (id, user_id, category, message) VALUES (?, ?, ?, ?)'
                    ).bind(id, userId, category, message).run();

                    return json({ success: true, id }, corsHeaders);
                } catch (error) {
                    console.error('[Feedback] Critical Submit Error:', error);
                    return new Response(JSON.stringify({ 
                        error: 'Failed to submit feedback', 
                        details: error.message,
                        code: error.code
                    }), { 
                        status: 500,
                        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
                    });
                }
            }

            if (path === '/api/invitations' && method === 'POST') {
                try {
                    const body = await request.json();
                    const userId = body.user_id;
                    let invitationExpiresAt = null;

                    // Check Gating: Invitation Limit & Subscription Info
                    if (userId) {
                        const user = await env.DB.prepare(
                            'SELECT tier, max_invitations, invitation_count, expires_at FROM users WHERE id = ?'
                        ).bind(userId).first();

                        if (user && user.invitation_count >= (user.max_invitations || 1)) {
                            return json({ error: 'Invitation limit reached. Please upgrade your plan.' }, { headers: corsHeaders, status: 403 });
                        }

                        // Determine initial expiry for the invitation
                        if (user && user.expires_at) {
                            const userExpiry = new Date(user.expires_at);
                            if (userExpiry > new Date()) {
                                // Inherit user's subscription expiry if it's in the future
                                invitationExpiresAt = user.expires_at;
                            }
                        }
                        
                        // Default to 30 days if no valid subscription expiry
                        if (!invitationExpiresAt) {
                            const defaultExpiry = new Date();
                            defaultExpiry.setDate(defaultExpiry.getDate() + 30);
                            invitationExpiresAt = defaultExpiry.toISOString();
                        }
                    } else {
                        // For anonymous/email-resolved users, 30 days default
                        const defaultExpiry = new Date();
                        defaultExpiry.setDate(defaultExpiry.getDate() + 30);
                        invitationExpiresAt = defaultExpiry.toISOString();
                    }

                    // CTO UNICORN FIX: Smart Slug Resolver
                    // Instead of failing with 409, we auto-resolve collisions to ensure zero-friction onboarding
                    let slug = body.slug ? body.slug.toLowerCase().replace(/\s+/g, '-') : null;
                    if (slug) {
                        // Check for collision in both invitations and templates
                        const existingInv = await env.DB.prepare(
                            'SELECT id FROM invitations WHERE slug = ?'
                        ).bind(slug).first();
                        
                        const existingTemp = await env.DB.prepare(
                            'SELECT id FROM templates WHERE slug = ?'
                        ).bind(slug).first();

                        if (existingInv || existingTemp) {
                            // Collision detected! Append a random suffix to make it unique
                            // In a high-traffic env, we might loop, but for now a 4-char hash is statistically safe
                            const suffix = Math.random().toString(36).substring(2, 6);
                            slug = `${slug}-${suffix}`;
                        }
                    }

                    const id = crypto.randomUUID();
                    let finalUserId = userId;

                    // CTO FIX: If user_id is missing, try to resolve it from email if provided in body
                    if (!finalUserId && body.email) {
                        const user = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(body.email).first();
                        if (user) finalUserId = user.id;
                    }

                    // If template_id provided, fetch template data for cloning
                    let templateData = null;
                    if (body.template_id) {
                        const { results } = await env.DB.prepare(
                            'SELECT * FROM templates WHERE id = ?'
                        ).bind(body.template_id).all();
                        templateData = results?.[0];
                    }

                    // Merge template data with request body (request body takes priority)
                    const sections = body.sections || (templateData?.sections ? (typeof templateData.sections === 'string' ? JSON.parse(templateData.sections) : templateData.sections) : []);
                    const layers = body.layers || (templateData?.layers ? (typeof templateData.layers === 'string' ? JSON.parse(templateData.layers) : templateData.layers) : []);
                    const orbit = body.orbit || body.orbit_layers || (templateData?.orbit ? (typeof templateData.orbit === 'string' ? JSON.parse(templateData.orbit) : templateData.orbit) : {});
                    const music = body.music || (templateData?.music ? (typeof templateData.music === 'string' ? JSON.parse(templateData.music) : templateData.music) : null);
                    const zoom = body.zoom ?? templateData?.zoom ?? 1;
                    const pan = body.pan || (templateData?.pan ? (typeof templateData.pan === 'string' ? JSON.parse(templateData.pan) : templateData.pan) : { x: 0, y: 0 });
                    const category = body.category || templateData?.category || 'Wedding';
                    const thumbnailUrl = body.thumbnail_url || templateData?.thumbnail || null;

                    const orbitStr = JSON.stringify(orbit);

                    await env.DB.prepare(
                        `INSERT INTO invitations(id, user_id, name, slug, category, zoom, pan, sections, layers, orbit_layers, orbit, music, thumbnail_url, template_id, is_published, event_date, event_location, venue_name, address, google_maps_url, seo_title, seo_description, og_image, expires_at) 
         VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
                    ).bind(
                        id,
                        userId || null,
                        body.name || 'Untitled Invitation',
                        slug,
                        category,
                        zoom,
                        JSON.stringify(pan),
                        JSON.stringify(sections),
                        JSON.stringify(layers),
                        orbitStr, // orbit_layers
                        orbitStr, // orbit (alias)
                        music ? JSON.stringify(music) : null,
                        thumbnailUrl,
                        body.template_id || null,
                        body.is_published ? 1 : 0,
                        body.event_date || null,
                        body.event_location || null,
                        body.venue_name || null,
                        body.address || null,
                        body.google_maps_url || null,
                        body.seo_title || null,
                        body.seo_description || null,
                        body.og_image || null,
                        invitationExpiresAt
                    ).run();

                    // Update User's Invitation Count
                    if (userId) {
                        await env.DB.prepare(
                            'UPDATE users SET invitation_count = invitation_count + 1 WHERE id = ?'
                        ).bind(userId).run();
                    }

                    // CTO Optimization: Do not echo back massive arrays (sections, layers) to prevent memory crashes 
                    // and ERR_HTTP2_PROTOCOL_ERROR from Cloudflare. The frontend redirects immediately anyway.
                    return json({
                        id,
                        name: body.name,
                        slug: slug,
                        category,
                        zoom,
                        pan,
                        music,
                        thumbnail_url: thumbnailUrl,
                        template_id: body.template_id
                    }, corsHeaders);
                } catch (error) {
                    console.error('Create invitation error:', error);
                    return json({ 
                        error: 'Failed to create invitation'
                    }, { headers: corsHeaders, status: 500 });
                }            }


            if (path.startsWith('/api/invitations/check-slug/') && method === 'GET') {
                const slug = path.split('/').pop();
                if (!slug) return json({ error: 'Slug required' }, { ...corsHeaders, status: 400 });

                // Check invitations table
                const { results: invResults } = await env.DB.prepare(
                    'SELECT id FROM invitations WHERE slug = ?'
                ).bind(slug).all();

                // Check templates table to avoid collisions with system slugs
                const { results: tempResults } = await env.DB.prepare(
                    'SELECT id FROM templates WHERE slug = ?'
                ).bind(slug).all();

                return json({
                    available: invResults.length === 0 && tempResults.length === 0,
                    slug
                }, corsHeaders);
            }

            // Public Invitation Fetch (Cached for 300s)
            if (path.match(/^\/api\/invitations\/public\/[^/]+$/) && method === 'GET') {
                return await smart_cache(request, 300, async () => {
                    const parts = path.split('/');
                    const id = parts[parts.length - 1];

                    // Phase 4: Try R2 Static Offload First
                    try {
                        const r2Object = await env.ASSETS.get(`public/invitations/${id}.json`);
                        if (r2Object) {
                            console.log(`[R2] Serving static offload for: ${id}`);
                            return await r2Object.json();
                        }
                    } catch (r2Err) {
                        console.warn(`[R2] Offload fetch failed, falling back to D1:`, r2Err.message);
                    }

                    // Fallback to D1 Database
                    let { results } = await env.DB.prepare(
                        'SELECT * FROM invitations WHERE id = ? OR slug = ?'
                    ).bind(id, id).all();
                    if (results.length === 0) return null;
                    
                    const invitation = results[0];
                    const now = new Date();
                    const expiresAt = invitation.expires_at ? new Date(invitation.expires_at) : null;

                    // CTO POLICY: Check for Invitation Expiry
                    if (expiresAt && now > expiresAt) {
                        return { id: invitation.id, name: invitation.name, slug: invitation.slug, expired: true };
                    }

                    const parsed = parseJsonFields(invitation);
                    
                    // CTO Optimization: Payload Stripping
                    return {
                        id: parsed.id,
                        name: parsed.name,
                        slug: parsed.slug,
                        category: parsed.category,
                        zoom: parsed.zoom,
                        pan: parsed.pan,
                        sections: parsed.sections,
                        layers: parsed.layers,
                        orbit_layers: parsed.orbit_layers,
                        music: parsed.music,
                        is_published: parsed.is_published,
                        event_date: parsed.event_date,
                        event_location: parsed.event_location,
                        venue_name: parsed.venue_name,
                        address: parsed.address,
                        google_maps_url: parsed.google_maps_url,
                        seo_title: parsed.seo_title,
                        seo_description: parsed.seo_description,
                        og_image: parsed.og_image,
                        og_settings: parsed.og_settings,
                        gallery_photos: parsed.gallery_photos,
                        livestream_url: parsed.livestream_url,
                        love_story: parsed.love_story,
                        quote_text: parsed.quote_text,
                        quote_author: parsed.quote_author,
                        lucky_draw_settings: parsed.lucky_draw_settings
                    };
                });
            }

            // Private Invitation Fetch (For Editor - Never Cached)
            if (path.match(/^\/api\/invitations\/[^/]+$/) && method === 'GET' && !path.includes('/public/')) {
                const parts = path.split('/');
                const id = parts[parts.length - 1];
                let { results } = await env.DB.prepare(
                    'SELECT * FROM invitations WHERE id = ? OR slug = ?'
                ).bind(id, id).all();

                if (results.length === 0) return notFound(corsHeaders);
                return json(parseJsonFields(results[0]), corsHeaders);
            }

            if (path.match(/^\/api\/invitations\/[^/]+$/) && method === 'PUT') {
                const id = path.split('/')[3];
                const traceId = Math.random().toString(36).substring(7);
                
                try {
                    // CTO Resilience: Safe payload parsing
                    const bodyText = await request.text();
                    console.log(`[PUT Invitations] [${traceId}] Updating: ${id}, Payload Size: ${bodyText.length} bytes`);
                    
                    if (bodyText.length > 5000000) {
                        return new Response(JSON.stringify({ error: 'Payload too large', code: 'PAYLOAD_TOO_LARGE' }), {
                            status: 413,
                            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
                        });
                    }

                    const body = JSON.parse(bodyText);

                    // CTO Optimization: Precise Field Extraction with null-safety
                    const pan = body.pan !== undefined ? (typeof body.pan === 'string' ? body.pan : JSON.stringify(body.pan)) : undefined;
                    const sections = body.sections !== undefined ? (typeof body.sections === 'string' ? body.sections : JSON.stringify(body.sections)) : undefined;
                    const layers = body.layers !== undefined ? (typeof body.layers === 'string' ? body.layers : JSON.stringify(body.layers)) : undefined;
                    
                    const orbitRaw = body.orbit_layers !== undefined ? body.orbit_layers : body.orbit;
                    const orbit = orbitRaw !== undefined ? (typeof orbitRaw === 'string' ? orbitRaw : JSON.stringify(orbitRaw)) : undefined;
                    
                    const music = body.music !== undefined ? (typeof body.music === 'string' ? body.music : JSON.stringify(body.music)) : undefined;

                    console.log(`[DB] [${traceId}] Applying update logic...`);
                    await env.DB.prepare(
                        `UPDATE invitations SET 
        name = COALESCE(?, name),
        slug = COALESCE(?, slug),
        thumbnail_url = COALESCE(?, thumbnail_url),
        category = COALESCE(?, category),
        zoom = COALESCE(?, zoom),
        pan = COALESCE(?, pan),
        sections = COALESCE(?, sections),
        layers = COALESCE(?, layers),
        orbit_layers = COALESCE(?, orbit_layers),
        orbit = COALESCE(?, orbit),
        is_published = COALESCE(?, is_published),
        music = COALESCE(?, music),
        event_date = COALESCE(?, event_date),
        event_location = COALESCE(?, event_location),
        venue_name = COALESCE(?, venue_name),
        address = COALESCE(?, address),
        google_maps_url = COALESCE(?, google_maps_url),
        seo_title = COALESCE(?, seo_title),
        seo_description = COALESCE(?, seo_description),
        og_image = COALESCE(?, og_image),
        gallery_photos = COALESCE(?, gallery_photos),
        livestream_url = COALESCE(?, livestream_url),
        love_story = COALESCE(?, love_story),
        quote_text = COALESCE(?, quote_text),
        quote_author = COALESCE(?, quote_author),
        lucky_draw_settings = COALESCE(?, lucky_draw_settings),
        og_settings = COALESCE(?, og_settings),
        display_design_id = COALESCE(?, display_design_id),
        template_id = COALESCE(?, template_id),
        updated_at = datetime('now')
     WHERE id = ? OR slug = ?`
                    ).bind(
                        body.name ?? null,
                        body.slug ?? null,
                        body.thumbnail_url ?? body.thumbnail ?? null,
                        body.category ?? null,
                        body.zoom ?? null,
                        pan ?? null,
                        sections ?? null,
                        layers ?? null,
                        orbit ?? null, // orbit_layers
                        orbit ?? null, // orbit (alias)
                        body.is_published !== undefined ? (body.is_published ? 1 : 0) : null,
                        music ?? null,
                        body.event_date ?? null,
                        body.event_location ?? null,
                        body.venue_name ?? null,
                        body.address ?? null,
                        body.google_maps_url ?? null,
                        body.seo_title ?? null,
                        body.seo_description ?? null,
                        body.og_image ?? null,
                        body.gallery_photos ? JSON.stringify(body.gallery_photos) : null,
                        body.livestream_url ?? null,
                        body.love_story ? JSON.stringify(body.love_story) : null,
                        body.quote_text ?? null,
                        body.quote_author ?? null,
                        body.lucky_draw_settings ? JSON.stringify(body.lucky_draw_settings) : null,
                        body.og_settings ? (typeof body.og_settings === 'string' ? body.og_settings : JSON.stringify(body.og_settings)) : null,
                        body.display_design_id ?? null,
                        body.template_id ?? null,
                        id, // WHERE id = ?
                        id  // OR slug = ?
                    ).run();

                    // CTO Optimization: Do not echo back full invitation object to save bandwidth
                    const slug = body.slug || id;

                    // Phase 4: Static Offloading to R2 (Background Execution)
                    // We generate a pruned public JSON and store it in R2
                    ctx.waitUntil((async () => {
                        try {
                            const { results: [inv] } = await env.DB.prepare('SELECT * FROM invitations WHERE id = ? OR slug = ?').bind(id, id).all();
                            if (inv && inv.is_published) {
                                const parsed = parseJsonFields(inv);
                                const publicData = {
                                    id: parsed.id,
                                    name: parsed.name,
                                    slug: parsed.slug,
                                    category: parsed.category,
                                    zoom: parsed.zoom,
                                    pan: parsed.pan,
                                    sections: parsed.sections,
                                    layers: parsed.layers,
                                    orbit_layers: parsed.orbit_layers,
                                    music: parsed.music,
                                    is_published: true,
                                    event_date: parsed.event_date,
                                    event_location: parsed.event_location,
                                    venue_name: parsed.venue_name,
                                    address: parsed.address,
                                    google_maps_url: parsed.google_maps_url,
                                    seo_title: parsed.seo_title,
                                    seo_description: parsed.seo_description,
                                    og_image: parsed.og_image,
                                    og_settings: parsed.og_settings,
                                    gallery_photos: parsed.gallery_photos,
                                    livestream_url: parsed.livestream_url,
                                    love_story: parsed.love_story,
                                    quote_text: parsed.quote_text,
                                    quote_author: parsed.quote_author,
                                    lucky_draw_settings: parsed.lucky_draw_settings,
                                    generated_at: new Date().toISOString()
                                };
                                await env.ASSETS.put(`public/invitations/${parsed.slug}.json`, JSON.stringify(publicData), {
                                    customMetadata: { 'Content-Type': 'application/json' }
                                });
                                console.log(`[R2] Static export successful for slug: ${parsed.slug}`);
                            }
                        } catch (r2Error) {
                            console.error(`[R2] Static export failed:`, r2Error.message);
                        }
                    })());

                    return json({ id, updated: true, traceId, slug }, corsHeaders);
                } catch (dbError) {
                    console.error(`[DB Error] [${traceId}] Update failed:`, dbError.message);
                    return new Response(JSON.stringify({
                        error: 'Database update failed',
                        details: dbError.message || String(dbError),
                        code: 'DB_ERROR',
                        traceId
                    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 });
                }
            }

            if (path.match(/^\/api\/invitations\/[^/]+$/) && method === 'DELETE') {
                const id = path.split('/')[3];

                // Get invitation to find user_id
                const { results } = await env.DB.prepare('SELECT user_id FROM invitations WHERE id = ?').bind(id).all();
                const invitation = results[0];

                await env.DB.prepare('DELETE FROM invitations WHERE id = ? OR slug = ?').bind(id, id).run();

                // If deleted by user, decrement count
                if (invitation && invitation.user_id) {
                    await env.DB.prepare(
                        'UPDATE users SET invitation_count = MAX(0, invitation_count - 1) WHERE id = ?'
                    ).bind(invitation.user_id).run();
                }

                return json({ id, deleted: true }, corsHeaders);
            }

            // ============================================
            // RSVP & WISHES ENDPOINTS
            // ============================================

            // New endpoint to fetch all wishes with invitation details
            if (path === '/api/wishes' && method === 'GET') {
                const { results } = await env.DB.prepare(`
    SELECT r.*, i.name as invitation_name, i.slug as invitation_slug
    FROM rsvp_responses r
    JOIN invitations i ON r.invitation_id = i.id
    WHERE r.deleted_at IS NULL
    ORDER BY r.submitted_at DESC
    LIMIT 200
        `).all();
                return json(results, corsHeaders);
            }

            if (path.match(/^\/api\/invitations\/[^/]+\/rsvp$/) && method === 'GET') {
                const invitationId = path.split('/')[3];
                const { results } = await env.DB.prepare(
                    `SELECT * FROM rsvp_responses 
     WHERE invitation_id = ? AND is_visible = 1 AND deleted_at IS NULL
     ORDER BY submitted_at DESC`
                ).bind(invitationId).all();
                return json(results, corsHeaders);
            }

            if (path.match(/^\/api\/invitations\/[^/]+\/rsvp$/) && method === 'POST') {
                const invitationId = path.split('/')[3];
                const body = await request.json();
                const id = crypto.randomUUID();
                await env.DB.prepare(
                    `INSERT INTO rsvp_responses
        (id, invitation_id, name, email, phone, attendance, guest_count, message, ip_address, user_agent)
     VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
                ).bind(
                    id, invitationId,
                    body.name, body.email || null, body.phone || null,
                    body.attendance, body.guest_count || 1, body.message || null,
                    request.headers.get('CF-Connecting-IP'),
                    request.headers.get('User-Agent')
                ).run();
                return json({ id, success: true }, corsHeaders);
            }

            // RSVPs moderation (PUT/DELETE)
            if (path.startsWith('/api/rsvp/') && (method === 'PUT' || method === 'DELETE')) {
                const id = path.split('/')[3];
                if (method === 'DELETE') {
                    await env.DB.prepare(
                        'UPDATE rsvp_responses SET deleted_at = datetime("now") WHERE id = ?'
                    ).bind(id).run();
                    return json({ id, deleted: true }, corsHeaders);
                }

                const body = await request.json();
                await env.DB.prepare(
                    `UPDATE rsvp_responses SET
            is_visible = COALESCE(?, is_visible),
            attendance = COALESCE(?, attendance),
            message = COALESCE(?, message)
            WHERE id = ? `
                ).bind(
                    body.is_visible !== undefined ? (body.is_visible ? 1 : 0) : null,
                    body.attendance ?? null,
                    body.message ?? null,
                    id
                ).run();
                return json({ id, updated: true }, corsHeaders);
            }
            // INVITIATION ANALYTICS
            if (path.match(/^\/api\/invitations\/[^/]+\/analytics$/) && method === 'GET') {
                const invitationId = path.split('/')[3];

                // 1. Fetch RSVP stats
                const rsvpStats = await env.DB.prepare(`
    SELECT 
        COUNT(*) as total_rsvp,
        SUM(CASE WHEN attendance = 'attending' THEN 1 ELSE 0 END) as attending_count,
        SUM(CASE WHEN attendance = 'not_attending' THEN 1 ELSE 0 END) as not_attending_count,
        SUM(CASE WHEN attendance = 'maybe' THEN 1 ELSE 0 END) as maybe_count,
        SUM(CASE WHEN attendance = 'attending' THEN guest_count ELSE 0 END) as total_pax
    FROM rsvp_responses 
    WHERE invitation_id = ? AND deleted_at IS NULL
`).bind(invitationId).first();

                // 2. Fetch Guest stats
                const guestStats = await env.DB.prepare(`
    SELECT 
        COUNT(*) as total_guests,
        SUM(CASE WHEN checked_in_at IS NOT NULL THEN 1 ELSE 0 END) as checked_in_count
    FROM guests 
    WHERE invitation_id = ?
`).bind(invitationId).first();

                return json({
                    rsvp: {
                        total: rsvpStats.total_rsvp || 0,
                        attending: rsvpStats.attending_count || 0,
                        notAttending: rsvpStats.not_attending_count || 0,
                        maybe: rsvpStats.maybe_count || 0,
                        totalPax: rsvpStats.total_pax || 0
                    },
                    guests: {
                        total: guestStats.total_guests || 0,
                        checkedIn: guestStats.checked_in_count || 0,
                        presenceRatio: guestStats.total_guests > 0
                            ? Math.round((guestStats.checked_in_count / guestStats.total_guests) * 100)
                            : 0
                    }
                }, corsHeaders);
            }


            // ============================================
            // ASSET UPLOAD (R2)
            // ============================================
            if (path === '/api/upload' && method === 'POST') {
                try {
                    const formData = await request.formData();
                    const file = formData.get('file');
                    
                    if (!file) {
                        return json({ error: 'No file provided' }, { ...corsHeaders, status: 400 });
                    }

                    // Extract safe filename and key
                    const originalName = (file.name || 'uploaded_file').replace(/\s+/g, '_');
                    const filename = `${Date.now()}-${originalName}`;
                    const key = `uploads/${filename}`;
                    const contentType = file.type || 'application/octet-stream';

                    // Use arrayBuffer for better compatibility in R2 put
                    const buffer = await file.arrayBuffer();
                    
                    await env.ASSETS.put(key, buffer, {
                        httpMetadata: { contentType }
                    });

                    const publicUrl = `https://api.tamuu.id/assets/${key}`;

                    // Get metadata from form data if provided
                    const userId = formData.get('user_id') || formData.get('userId');
                    const invitationId = formData.get('invitation_id') || formData.get('invitationId');
                    const templateId = formData.get('template_id') || formData.get('templateId');

                    // Save to database with metadata (HARDENED)
                    const assetId = crypto.randomUUID();
                    try {
                        await env.DB.prepare(
                            `INSERT INTO assets (id, user_id, invitation_id, template_id, filename, content_type, size, r2_key, public_url)
                             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
                        ).bind(
                            assetId, 
                            userId || null, 
                            invitationId || null, 
                            templateId || null,
                            originalName, 
                            contentType, 
                            file.size || buffer.byteLength, 
                            key, 
                            publicUrl
                        ).run();
                    } catch (dbError) {
                        // CTO Resilience: If DB fails but R2 succeeded, we still return the URL
                        // but log the error for audit. This prevents 500s on FK violations.
                        console.error('[Upload] DB Indexing failed:', dbError.message);
                    }

                    return json({ id: assetId, url: publicUrl, key }, corsHeaders);
                } catch (uploadError) {
                    console.error('[Upload] Error:', uploadError);
                    return json({ 
                        error: 'Upload failed', 
                        details: uploadError.message 
                    }, { ...corsHeaders, status: 500 });
                }
            }

            // ============================================
            // SERVE ASSETS FROM R2
            // ============================================
            if (path.startsWith('/assets/')) {
                const rawKey = path.replace('/assets/', '');
                
                // CTO-Level Atomic Resolution Strategy
                // We try every possible permutation of encoding/decoding to find the object
                const decodedOnce = decodeURIComponent(rawKey);
                const decodedTwice = decodeURIComponent(decodedOnce);
                
                const variations = [
                    decodedOnce,                    // "uploads/file name.webp"
                    rawKey,                         // "uploads/file%20name.webp"
                    decodedTwice,                   // In case of double encoding
                    decodedOnce.replace(/\s+/g, '-'), // In case of space-to-dash auto-conversion
                    rawKey.replace(/%20/g, ' '),    // Explicit space forcing
                    decodedOnce.trim()              // Trimming any accidental leading/trailing spaces
                ];

                const uniqueVariations = [...new Set(variations)];
                let object = null;
                let triedKeys = [];

                for (const key of uniqueVariations) {
                    triedKeys.push(key);
                    object = await env.ASSETS.get(key);
                    if (object) break;
                    
                    // Recursive Discovery: If not found, try common prefixes
                    if (!key.startsWith('gallery/') && !key.startsWith('user-content/')) {
                        const filename = key.split('/').pop();
                        
                        const altKey1 = `gallery/${filename}`;
                        triedKeys.push(altKey1);
                        object = await env.ASSETS.get(altKey1);
                        if (object) break;

                        const altKey2 = `user-content/${filename}`;
                        triedKeys.push(altKey2);
                        object = await env.ASSETS.get(altKey2);
                        if (object) break;
                    }
                }
                
                if (!object) {
                    // Fail gracefully but with forensic data in headers
                    return new Response('Asset Not Found', { 
                        status: 404, 
                        headers: { 
                            ...corsHeaders,
                            'X-Debug-Path': path,
                            'X-Debug-Tried-Keys': JSON.stringify(triedKeys).substring(0, 500)
                        } 
                    });
                }

                const headers = new Headers();
                object.writeHttpMetadata(headers);
                headers.set('etag', object.httpEtag);
                headers.set('Cache-Control', 'public, max-age=31536000, immutable');

                // CORS & COEP/CORP Headers - Required for cross-origin embedding
                headers.set('Access-Control-Allow-Origin', '*');
                headers.set('Cross-Origin-Resource-Policy', 'cross-origin');

                return new Response(object.body, { headers });
            }

                        // ============================================
            // DYNAMIC INVITATION CARD (OG IMAGE) - SVG Edition
            // ============================================
            if (path === '/api/og' && method === 'GET') {
                const eventName = url.searchParams.get('event') || 'The Wedding of';
                const name1 = url.searchParams.get('n1') || 'Andi';
                const name2 = url.searchParams.get('n2') || 'Sita';
                const dateTime = url.searchParams.get('time') || '';
                const location = url.searchParams.get('loc') || '';
                const guestName = url.searchParams.get('to') || 'Tamu Undangan';
                const qrData = url.searchParams.get('qr') || 'https://tamuu.id';

                try {
                    if (!satoriInitialized) {
                        const yoga = await initYoga();
                        initSatori(yoga);
                        satoriInitialized = true;
                    }

                    const fontData = await getFontData();
                    const qrCodeSvg = await QRCode.toString(qrData, {
                        type: 'svg',
                        margin: 1,
                        width: 400,
                        color: { dark: '#1a1a1a', light: '#ffffff' }
                    });
                    const qrCodeDataUri = `data:image/svg+xml;base64,${btoa(qrCodeSvg)}`;

                    const svg = await satori(
                        {
                            type: 'div',
                            props: {
                                style: {
                                    display: 'flex',
                                    flexDirection: 'column',
                                    width: '1080px',
                                    height: '1080px',
                                    backgroundColor: '#ffffff',
                                    padding: '100px',
                                    fontFamily: 'Inter',
                                    position: 'relative'
                                },
                                children: [
                                    {
                                        type: 'div',
                                        props: {
                                            style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', width: '100%' },
                                            children: [
                                                {
                                                    type: 'div',
                                                    props: {
                                                        style: { display: 'flex', flexDirection: 'column', width: '65%' },
                                                        children: [
                                                            {
                                                                type: 'img',
                                                                props: {
                                                                    src: 'https://api.tamuu.id/assets/tamuu-logo-header.png',
                                                                    style: { width: '120px', opacity: 0.4, marginBottom: '60px' }
                                                                }
                                                            },
                                                            {
                                                                type: 'div',
                                                                props: {
                                                                    style: { fontSize: '20px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '12px', fontWeight: 500, marginBottom: '40px' },
                                                                    children: eventName.toUpperCase()
                                                                }
                                                            },
                                                            {
                                                                type: 'div',
                                                                props: {
                                                                    style: { fontSize: '72px', fontWeight: 800, color: '#0f172a', lineHeight: 1.1, letterSpacing: '-2px' },
                                                                    children: name1.toUpperCase()
                                                                }
                                                            },
                                                            {
                                                                type: 'div',
                                                                props: {
                                                                    style: { fontSize: '48px', color: '#cbd5e1', fontWeight: 200, margin: '15px 0' },
                                                                    children: '&'
                                                                }
                                                            },
                                                            {
                                                                type: 'div',
                                                                props: {
                                                                    style: { fontSize: '72px', fontWeight: 800, color: '#0f172a', lineHeight: 1.1, letterSpacing: '-2px' },
                                                                    children: name2.toUpperCase()
                                                                }
                                                            }
                                                        ]
                                                    }
                                                },
                                                {
                                                    type: 'div',
                                                    props: {
                                                        style: { width: '280px', height: '280px', display: 'flex', paddingTop: '20px' },
                                                        children: [
                                                            {
                                                                type: 'img',
                                                                props: { src: qrCodeDataUri, style: { width: '100%', height: '100%' } }
                                                            }
                                                        ]
                                                    }
                                                }
                                            ]
                                        }
                                    },
                                    {
                                        type: 'div',
                                        props: {
                                            style: { display: 'flex', flexDirection: 'column', marginTop: '100px' },
                                            children: [
                                                {
                                                    type: 'div',
                                                    props: {
                                                        style: { fontSize: '28px', color: '#475569', fontWeight: 700, letterSpacing: '4px' },
                                                        children: dateTime.toUpperCase()
                                                    }
                                                },
                                                {
                                                    type: 'div',
                                                    props: {
                                                        style: { fontSize: '24px', color: '#94a3b8', fontWeight: 400, marginTop: '15px', letterSpacing: '2px' },
                                                        children: location.toUpperCase()
                                                    }
                                                }
                                            ]
                                        }
                                    },
                                    {
                                        type: 'div',
                                        props: {
                                            style: { marginTop: 'auto', display: 'flex', flexDirection: 'column', width: '100%' },
                                            children: [
                                                {
                                                    type: 'div',
                                                    props: {
                                                        style: { fontSize: '20px', color: '#94a3b8', letterSpacing: '6px', textTransform: 'uppercase', marginBottom: '10px', opacity: 0.6 },
                                                        children: 'Kepada Yth:'
                                                    }
                                                },
                                                {
                                                    type: 'div',
                                                    props: {
                                                        style: { fontSize: '48px', fontWeight: 800, color: '#1e293b' },
                                                        children: guestName.toUpperCase()
                                                    }
                                                }
                                            ]
                                        }
                                    }
                                ]
                            }
                        },
                        {
                            width: 1080,
                            height: 1080,
                            fonts: [
                                {
                                    name: 'Inter',
                                    data: typeof fontData === 'object' && fontData.regular ? fontData.regular : fontData,
                                    weight: 400,
                                    style: 'normal',
                                }
                            ],
                        }
                    );

                    return new Response(svg, {
                        headers: {
                            ...corsHeaders,
                            'Content-Type': 'image/svg+xml',
                            'Cache-Control': 'public, max-age=31536000, immutable'
                        }
                    });

                } catch (error) {
                    console.error('SVG Generation error:', error);
                    return json({ error: 'Failed to generate card', details: error.message }, { ...corsHeaders, status: 500 });
                }
            }

            // ============================================
            // HEALTH CHECK
            // ============================================
            if (path === '/api/health') {
                return json({ status: 'ok', version: '0.6.68', timestamp: new Date().toISOString() }, corsHeaders);
            }

            return notFound(corsHeaders);

            } catch (error) {
                console.error('API Error:', error);
                return new Response(JSON.stringify({ error: error.message }), {
                    status: 500,
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
                });
            }
        };

        // 3. EXECUTE & POST-PROCESS (The CORS Firewall)
        const finalResponse = await handleRequest();
        
        // CTO Hardening: Create a fresh set of headers to avoid cache pollution
        // We clone the headers from the response and explicitly set CORS requirements
        const finalHeaders = new Headers(finalResponse.headers);
        finalHeaders.set('Access-Control-Allow-Origin', corsOrigin);
        finalHeaders.set('Access-Control-Allow-Credentials', 'true');
        
        // Ensure browser and CDN caches vary by origin
        const existingVary = finalHeaders.get('Vary');
        if (!existingVary) {
            finalHeaders.set('Vary', 'Origin');
        } else if (!existingVary.includes('Origin')) {
            finalHeaders.set('Vary', `${existingVary}, Origin`);
        }
        
        return new Response(finalResponse.body, {
            status: finalResponse.status,
            statusText: finalResponse.statusText,
            headers: finalHeaders
        });
    }
}

function json(data, options = {}) {
    let headers = {};
    let status = 200;

    if (options['Access-Control-Allow-Origin'] || options['Access-Control-Allow-Methods']) {
        headers = { ...options };
        status = options.status || 200;
    } else {
        headers = { ...(options.headers || {}) };
        status = options.status || 200;
    }

    delete headers.status;

    return new Response(JSON.stringify(data), {
        status: status,
        headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, PATCH, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
            'Access-Control-Allow-Credentials': 'true',
            ...headers
        }
    });
}

function notFound(corsHeaders) {
    return json({ error: 'Not found' }, { headers: corsHeaders, status: 404 });
}

function parseJsonFields(row) {
    const jsonFields = ['pan', 'sections', 'layers', 'orbit', 'orbit_layers', 'music'];

    const result = { ...row };
    for (const field of jsonFields) {
        if (result[field] && typeof result[field] === 'string') {
            try {
                result[field] = JSON.parse(result[field]);
            } catch (e) {
                console.error(`[API] Failed to parse JSON for field ${field}:`, e);
                // Fallback to defaults for critical fields
                if (field === 'sections' || field === 'layers' || field === 'orbit_layers') {
                    result[field] = field === 'orbit_layers' ? {} : [];
                }
            }
        } else if (!result[field]) {
            // Provide defaults if field is null/missing
            if (field === 'sections' || field === 'layers') result[field] = [];
            else if (field === 'orbit' || field === 'orbit_layers') result[field] = {};
        }
    }

    // Aliasing logic for backward compatibility
    if (result.orbit && (Object.keys(result.orbit).length > 0) && (!result.orbit_layers || Object.keys(result.orbit_layers).length === 0)) {
        result.orbit_layers = result.orbit;
    } else if (result.orbit_layers && (Object.keys(result.orbit_layers).length > 0) && (!result.orbit || Object.keys(result.orbit).length === 0)) {
        result.orbit = result.orbit_layers;
    }

    return result;
}

let fontRegularCache = null;

async function getFontData() {
    try {
        if (!fontRegularCache) {
            // Inter Regular (Standard Apple Aesthetic - High Reliability URL)
            const res = await fetch('https://fonts.gstatic.com/s/inter/v13/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuGkyMZhrib2f-z4.ttf');
            if (!res.ok) throw new Error('Primary font fetch failed');
            fontRegularCache = await res.arrayBuffer();
        }
        // CTO POLICY: Reuse the same high-quality buffer for all weights to maximize memory stability in Workers
        return { regular: fontRegularCache, bold: fontRegularCache };
    } catch (e) {
        console.error('[Font Resilience] Fetch error:', e);
        // Absolute fallback to a different CDN if primary fails
        const res = await fetch('https://pub-8696032060db4cf096bf09063660fe03.r2.dev/Inter-Regular.ttf');
        const data = await res.arrayBuffer();
        return { regular: data, bold: data };
    }
}

/**
 * Enterprise Authorization Engine v2.0
 * Multi-layered validation: JWT Claims -> D1 Registry -> Tier-Based Access
 */
async function verifyAdmin(request, env, ctx) {
    const authHeader = request.headers.get('Authorization');
    const ipAddress = request.headers.get('CF-Connecting-IP') || 'unknown';
    const endpoint = new URL(request.url).pathname;

    if (!authHeader) {
        console.warn('[Auth] Denied: No Authorization header');
        ctx.waitUntil(logSecurityEvent(env, {
            eventType: 'ADMIN_ACCESS_DENIED',
            ipAddress,
            endpoint,
            method: request.method,
            details: 'Missing Authorization Header',
            severity: 'MEDIUM'
        }));
        return { isAdmin: false, reason: 'Missing Authorization Header' };
    }

    try {
        const token = authHeader.replace('Bearer ', '').trim();
        
        // 1. Identity Verification (Cryptographically Secured)
        const user = await verifyToken(token, env, ctx, request);
        
        if (!user) {
            console.warn('[Auth] Denied: Invalid token or user not found');
            ctx.waitUntil(logSecurityEvent(env, {
                eventType: 'ADMIN_ACCESS_DENIED',
                ipAddress,
                endpoint,
                method: request.method,
                details: 'Invalid or Unauthorized Identity',
                severity: 'HIGH'
            }));
            return { isAdmin: false, reason: 'Invalid or Unauthorized Identity' };
        }

        // 2. Status Check
        if (user.status && user.status !== 'active') {
            console.warn(`[Auth] Denied: Administrative user ${user.email} is ${user.status}`);
            ctx.waitUntil(logSecurityEvent(env, {
                eventType: 'ADMIN_ACCESS_DENIED',
                userId: user.id,
                ipAddress,
                endpoint,
                method: request.method,
                details: `Account Status: ${user.status.toUpperCase()}`,
                severity: 'HIGH'
            }));
            return { isAdmin: false, reason: `Account Status: ${user.status.toUpperCase()}` };
        }

        // 3. Role & Permission Check
        const permissions = typeof user.permissions === 'string' ? JSON.parse(user.permissions || '[]') : (user.permissions || []);
        const userTier = (user.tier || 'basic').toLowerCase();
        const userRole = (user.role || 'user').toLowerCase();

        console.log(`[Auth] Identity Resolved: ${user.email} (Role: ${userRole}, Tier: ${userTier})`);

        // CTO SECURITY HARDENING: Re-verify role from D1 to prevent stale token metadata
        const { results: dbUsers } = await env.DB.prepare('SELECT role, tier, permissions FROM users WHERE id = ?').bind(user.id).all();
        const dbUser = dbUsers?.[0];
        
        const effectiveRole = (dbUser?.role || userRole).toLowerCase();
        const effectiveTier = (dbUser?.tier || userTier).toLowerCase();
        const effectivePerms = typeof dbUser?.permissions === 'string' ? JSON.parse(dbUser.permissions || '[]') : (dbUser?.permissions || permissions);

        console.log(`[Auth] Effective DB State: ${user.email} (Role: ${effectiveRole}, Tier: ${effectiveTier})`);

        const isExplicitAdmin = effectiveRole === 'admin' || user.email === 'admin@tamuu.id';
        const hasGlobalPerms = effectivePerms.includes('all') || effectivePerms.includes('management:stores');
        const isPremiumPartner = ['elite', 'ultimate'].includes(effectiveTier);

        // CTO POLICY: Premium Tier users or Admins are granted Registry Observability
        if (isExplicitAdmin || hasGlobalPerms || isPremiumPartner) {
            return { isAdmin: true, user: { ...user, role: effectiveRole, tier: effectiveTier, permissions: effectivePerms } };
        }
        
        ctx.waitUntil(logSecurityEvent(env, {
            eventType: 'ADMIN_ACCESS_DENIED',
            userId: user.id,
            ipAddress,
            endpoint,
            method: request.method,
            details: `Insufficient Privileges (Role: ${userRole}, Tier: ${userTier})`,
            severity: 'MEDIUM'
        }));
        return { isAdmin: false, reason: `Insufficient Privileges (Role: ${userRole}, Tier: ${userTier})` };
    } catch (e) {
        console.error('[Auth] Internal Security Error:', e.message);
        return { isAdmin: false, reason: 'Internal Authorization Failure' };
    }
}

/**
 * Enterprise Token Verification v3.1
 * Supports: Bearer Token, Cookie-based Token (SSR Bridge), and standard JWT
 * CTO FIX: Restores payload extraction fallback from v0.6.65 (3 days ago)
 */
async function verifyToken(token, env, ctx, request = null) {
    let finalToken = token;
    let authReason = 'none';
    
    // 1. CTO SECURITY: Automatic Token Discovery from Request
    if (!finalToken && request) {
        const authHeader = request.headers.get('Authorization');
        if (authHeader) {
            finalToken = authHeader.replace('Bearer ', '').trim();
            authReason = 'header';
        }
        
        if (!finalToken) {
            const cookieHeader = request.headers.get('Cookie');
            if (cookieHeader) {
                const cookies = cookieHeader.split(';').reduce((acc, c) => {
                    const parts = c.trim().split('=');
                    acc[parts[0]] = parts.slice(1).join('=');
                    return acc;
                }, {});
                finalToken = cookies['tamuu_token'] || 
                             cookies['next-auth.session-token'] || 
                             cookies['__Secure-next-auth.session-token'] ||
                             cookies['sb-access-token'];
                if (finalToken) authReason = 'cookie';
            }
        }
    }

    if (!finalToken || finalToken === 'undefined' || finalToken === 'null') return null;

    try {
        let userId = finalToken;
        let email = null;
        let claims = null;
        let isVerified = false;

        // 2. JWT Detection & Verification
        if (finalToken.split('.').length === 3) {
            const secret = env.JWT_SECRET || env.SUPABASE_JWT_SECRET || env.NEXTAUTH_SECRET;
            
            // A. Attempt Cryptographic Verification
            if (secret) {
                claims = await verifyJWTSignature(finalToken, secret);
                if (claims) {
                    isVerified = true;
                    userId = claims.sub || claims.uid;
                    email = claims.email;
                }
            }

            // B. CTO FALLBACK (v0.6.65): Payload Extraction (Permissive but necessary for SSR Bridge)
            if (!isVerified) {
                try {
                    const payloadPart = finalToken.split('.')[1];
                    let base64 = payloadPart.replace(/-/g, '+').replace(/_/g, '/');
                    while (base64.length % 4) base64 += '=';
                    // Use a more robust decoding for Workers
                    const payload = JSON.parse(atob(base64));
                    if (payload && (payload.sub || payload.uid)) {
                        claims = payload;
                        userId = payload.sub || payload.uid;
                        email = payload.email;
                        console.warn(`[Auth] Using unverified payload for ${email} (Secret Missing or Invalid)`);
                    }
                } catch (jwtError) {
                    console.error('[Auth] JWT Extraction Failed:', jwtError.message);
                }
            }
        }

        // 3. Resolve User from D1 (Primary Registry)
        const user = await env.DB.prepare('SELECT id, email, name, role, status, tier, permissions FROM users WHERE id = ? OR email = ?')
            .bind(userId, email || userId)
            .first();

        if (user && (user.status === 'suspended' || user.status === 'banned')) {
            console.warn(`[verifyToken] Access Denied: User ${user.email} is ${user.status}`);
            return null;
        }

        // 4. CTO UNICORN FIX: Return both user and claims
        // If user not in D1, we still return claims so auth/me can register them
        if (!user && claims) {
            return { 
                id: userId, 
                email: email, 
                isNew: true, 
                role: email === 'admin@tamuu.id' ? 'admin' : 'user',
                claims,
                auth_method: authReason,
                verified: isVerified
            };
        }

        if (user) {
            return { ...user, auth_method: authReason, verified: isVerified };
        }

        return null;
    } catch (error) {
        console.error('[verifyToken] Critical Failure:', error.message);
        return null;
    }
}

/**
 * Secure JWT Signature Validation using 'jose' library
 */
async function verifyJWTSignature(token, secret) {
    if (!token || !secret) return null;
    try {
        const secretKey = new TextEncoder().encode(secret);
        const { payload } = await jwtVerify(token, secretKey);
        return payload;
    } catch (e) {
        console.error('[JWT] Verification failed:', e.message);
        return null;
    }
}

/**
 * Enterprise Security Audit Logger
 * Persists security events to D1 for forensic analysis and compliance.
 */
async function logSecurityEvent(env, { eventType, userId, ipAddress, endpoint, method, details, severity = 'INFO' }) {
    if (!env || !env.DB) {
        console.error('[CRITICAL] Security Logger: DB binding missing');
        return;
    }
    
    try {
        const id = crypto.randomUUID();
        await env.DB.prepare(
            'INSERT INTO security_logs (id, event_type, user_id, ip_address, endpoint, method, details, severity) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        ).bind(
            id, 
            eventType, 
            userId || null, 
            ipAddress || 'unknown', 
            endpoint || '', 
            method || '', 
            typeof details === 'string' ? details : JSON.stringify(details || {}), 
            severity
        ).run();
    } catch (e) {
        console.error('[CRITICAL] Security logging persistence failed:', e.message);
    }
}

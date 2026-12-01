-- D1 seed data for Ashish Jadhav's portfolio
CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  emoji TEXT DEFAULT '📦',
  tags TEXT, -- JSON array
  url TEXT,
  featured INTEGER DEFAULT 0,
  created_at INTEGER DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS skills (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  icon TEXT DEFAULT '🛠️',
  created_at INTEGER DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

-- Projects
INSERT INTO projects (title, description, emoji, tags, url, featured) VALUES
  ('DevSearch', 'Vertical developer search engine with 15 strict query operators, SQLite FTS5 + Meilisearch backends, $5-10/mo SaaS model.', '🔍', '["Search", "SaaS", "Python"]', 'https://ashish-portfolio.paper-kip.workers.dev', 1),
  ('Crypto Pay Monitor', 'Wallet-based subscription payment system. No Stripe, no KYC, no identity verification. Fully programmatic USDC/SOL payments.', '💳', '["Crypto", "Payments", "Solana"]', 'https://ashish-portfolio.paper-kip.workers.dev', 1),
  ('AgentOps / AgentIDE / ModelMesh', 'Three open-source alternatives to paid AI platforms — observability, development, and model serving. Local-first, Apache 2.0/MIT.', '🤖', '["AI", "Open Source", "Agent"]', 'https://ashish-portfolio.paper-kip.workers.dev', 1),
  ('Video Clipping Pipeline', 'yt-dlp + Whisper + ffmpeg pipeline for automated video clip creation. Vertical reels, transcription, AI-assisted editing.', '🎬', '["Video", "FFmpeg", "Whisper"]', 'https://ashish-portfolio.paper-kip.workers.dev', 1),
  ('Hyperliquid Funding Arb Scanner', 'Read-only funding rate arbitrage scanner for Hyperliquid perp markets. Delta-neutral opportunities with annualized yield estimates.', '📈', '["Crypto", "DeFi", "Trading"]', 'https://ashish-portfolio.paper-kip.workers.dev', 0);

-- Skills
INSERT INTO skills (name, category, icon) VALUES
  ('Hardware', 'Infrastructure', '🖥️'),
  ('MLOps', 'Infrastructure', '☁️'),
  ('Python', 'Backend', '🐍'),
  ('Web', 'Frontend', '🌐'),
  ('Crypto', 'Blockchain', '₿'),
  ('Video', 'Media', '🎥');

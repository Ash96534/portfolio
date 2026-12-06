-- D1 seed data for Ashish Jadhav's portfolio
-- Matches the live site (2 projects aligned to resume, 16 skills in 4 groups)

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

-- Projects (aligned to resume)
INSERT INTO projects (title, description, emoji, tags, url, featured) VALUES
  ('Aider Shell / OpenRouter CLI Pro', 'AI-assisted developer tool integrating coding-agent workflows with multi-model LLM access, project detection, file monitoring, and environment-aware execution.', '🐚', '["Python", "CLI", "AI", "OpenRouter"]', 'https://github.com/Ash96534/Aider-Shell', 1),
  ('Lapicomp', 'Matplotlib-based computational tool for data analysis and visualization.', '📊', '["Python", "Matplotlib", "Data"]', 'https://github.com/Ash96534/Lapicomp', 1);

-- Skills (4 groups aligned to resume)
INSERT INTO skills (name, category, icon) VALUES
  ('Python', 'Languages', '🐍'),
  ('C#/VB.NET', 'Languages', '💙'),
  ('C/C++', 'Languages', '⚡'),
  ('JavaScript', 'Languages', '🟨'),
  ('FastAPI', 'APIs & Frameworks', '🚀'),
  ('Flask', 'APIs & Frameworks', '🌶️'),
  ('NiceGUI', 'APIs & Frameworks', '🖥️'),
  ('PyTorch', 'AI/ML & Vision', '🔥'),
  ('OpenCV', 'AI/ML & Vision', '👁️'),
  ('CUDA', 'AI/ML & Vision', '🎮'),
  ('PostgreSQL', 'Data & DevOps', '🐘'),
  ('MySQL', 'Data & DevOps', '🐬'),
  ('SQLite', 'Data & DevOps', '🗄️'),
  ('Docker', 'Data & DevOps', '🐳'),
  ('GitLab', 'Data & DevOps', '🦊'),
  ('Azure DevOps', 'Data & DevOps', '☁️');

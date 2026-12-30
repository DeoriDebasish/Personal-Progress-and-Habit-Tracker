-- Everything you track, as one text. There is only ever one row.
CREATE TABLE progress (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  rev TEXT NOT NULL,
  data TEXT NOT NULL
) STRICT;

-- How it looked before the first change of each day.
CREATE TABLE backups (
  day TEXT PRIMARY KEY,
  data TEXT NOT NULL
) STRICT;

-- Not the password itself. What is in here is no use for getting in.
CREATE TABLE password (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  salt TEXT NOT NULL,
  proof_hash TEXT NOT NULL
) STRICT;

-- The code in the link that lets you choose a password, once.
CREATE TABLE invitation (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  code_hash TEXT NOT NULL
) STRICT;

-- The phones and computers that are signed in.
CREATE TABLE devices (
  token_hash TEXT PRIMARY KEY,
  added_on TEXT NOT NULL
) STRICT;

-- Wrong passwords of the last quarter of an hour, so that nobody can go on guessing.
CREATE TABLE wrong_tries (
  at INTEGER NOT NULL,
  address TEXT NOT NULL
) STRICT;

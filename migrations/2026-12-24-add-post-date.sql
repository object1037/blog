-- Give posts a date of their own, taken from the id that used to double as it.
-- Do not recreate the table: dropping it cascades to posts_to_tags.
ALTER TABLE posts ADD COLUMN date integer DEFAULT 0 NOT NULL;

UPDATE posts SET date = id;

CREATE UNIQUE INDEX posts_date_unique ON posts (date);

-- Rename the first `id:` line, unless it is below the frontmatter
UPDATE posts
SET content =
  substr(content, 1, instr(content, char(10) || 'id:'))
  || 'date:'
  || substr(content, instr(content, char(10) || 'id:') + 4)
WHERE instr(content, char(10) || 'id:') > 0
  AND instr(content, char(10) || 'id:') < instr(content, char(10) || '---');

-- Safe to run on an existing BookHive database. Existing books, loans and users are retained.
USE bookhive_db;
CREATE TABLE IF NOT EXISTS book_covers (
  book_id BIGINT NOT NULL PRIMARY KEY,
  image_bytes MEDIUMBLOB NOT NULL,
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_cover_book FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
) ENGINE=InnoDB;

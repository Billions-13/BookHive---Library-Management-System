package com.bookhive.service;

import com.bookhive.exception.NotFoundException;
import java.awt.Color;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.*;
import java.util.Locale;
import javax.imageio.ImageIO;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class BookCoverService {
    private final JdbcTemplate jdbc;

    public String url(Long bookId, String fallback, String isbn) {
        Integer count = jdbc.queryForObject("SELECT COUNT(*) FROM book_covers WHERE book_id=?", Integer.class, bookId);
        return resolve(bookId, count != null && count > 0, fallback, isbn);
    }

    // Resolve the whole visible page in one query, without reading image BLOBs.
    public java.util.Map<Long, String> urls(java.util.List<Long> ids) {
        java.util.Map<Long, String> result = new java.util.HashMap<>();
        if (ids.isEmpty()) return result;
        String placeholders = String.join(",", java.util.Collections.nCopies(ids.size(), "?"));
        jdbc.query("SELECT b.id,b.isbn,b.cover_url,c.book_id AS uploaded_id FROM books b "
                + "LEFT JOIN book_covers c ON c.book_id=b.id WHERE b.active AND b.id IN (" + placeholders + ")",
            rs -> {
                long id = rs.getLong("id");
                String cover = resolve(id, rs.getObject("uploaded_id") != null,
                    rs.getString("cover_url"), rs.getString("isbn"));
                if (cover != null && !cover.isBlank()) result.put(id, cover);
            }, ids.toArray());
        return result;
    }

    private String resolve(Long bookId, boolean uploaded, String fallback, String isbn) {
        if (uploaded) return "/books/" + bookId + "/cover";
        if (fallback != null && !fallback.isBlank()) return fallback;
        if (isbn != null && isbn.matches("[0-9]{13}")) {
            String path = "/images/covers/" + isbn + ".jpg";
            if (new org.springframework.core.io.ClassPathResource("static" + path).exists()) return path;
        }
        return null;
    }

    public byte[] load(Long bookId) {
        return jdbc.query("SELECT c.image_bytes FROM book_covers c JOIN books b ON b.id=c.book_id WHERE b.active AND b.id=?",
                (rs, row) -> rs.getBytes(1), bookId).stream().findFirst()
            .orElseThrow(() -> new NotFoundException("Cover not found"));
    }

    public void update(Long bookId, MultipartFile file, boolean remove) {
        if (file != null && !file.isEmpty()) {
            byte[] image = normalize(file);
            jdbc.update("INSERT INTO book_covers(book_id,image_bytes) VALUES (?,?) ON DUPLICATE KEY UPDATE image_bytes=?",
                bookId, image, image);
        } else if (remove) {
            jdbc.update("DELETE FROM book_covers WHERE book_id=?", bookId);
        }
    }

    /** Validate dimensions before decoding, discard metadata and store a bounded JPEG in MySQL. */
    private byte[] normalize(MultipartFile file) {
        if (file.getSize() > 2_000_000) throw new IllegalArgumentException("Cover images must be 2 MB or smaller.");
        try (var stream = file.getInputStream(); var input = ImageIO.createImageInputStream(stream)) {
            var readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw new IllegalArgumentException("Choose a JPEG or PNG image.");
            var reader = readers.next();
            try {
                if (!java.util.Set.of("jpeg", "png").contains(reader.getFormatName().toLowerCase(Locale.ROOT)))
                    throw new IllegalArgumentException("Choose a JPEG or PNG image.");
                reader.setInput(input);
                int w = reader.getWidth(0), h = reader.getHeight(0);
                if ((long) w * h > 12_000_000) throw new IllegalArgumentException("Use an image under 12 megapixels.");
                double scale = Math.min(1, 1000.0 / Math.max(w, h));
                BufferedImage output = new BufferedImage(Math.max(1,(int)(w*scale)), Math.max(1,(int)(h*scale)),
                    BufferedImage.TYPE_INT_RGB);
                var graphics = output.createGraphics();
                try {
                    graphics.setColor(Color.WHITE);
                    graphics.fillRect(0, 0, output.getWidth(), output.getHeight());
                    graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
                    graphics.drawImage(reader.read(0), 0, 0, output.getWidth(), output.getHeight(), null);
                } finally { graphics.dispose(); }
                var bytes = new ByteArrayOutputStream();
                ImageIO.write(output, "jpeg", bytes);
                return bytes.toByteArray();
            } finally { reader.dispose(); }
        } catch (IOException ex) {
            throw new IllegalArgumentException("The image could not be read. Choose a different JPEG or PNG.");
        }
    }
}

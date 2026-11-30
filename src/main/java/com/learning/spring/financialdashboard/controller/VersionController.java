package com.learning.spring.financialdashboard.controller;

import java.io.IOException;
import java.io.InputStream;
import java.util.Map;
import java.util.Properties;

import org.springframework.core.io.ClassPathResource;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Which version of the application this is and the day it was built (a release is built the day it is published). Both are copied at
 * build time from gradle.properties and the clock into app-info.properties; run without that filter (an IDE) they read "dev" and "".
 */
@RestController
@RequestMapping("/api/version")
public class VersionController {

    private final Map<String, String> info = read();

    @GetMapping
    public Map<String, String> get() {
        return info;
    }

    private static Map<String, String> read() {
        Properties p = new Properties();
        try (InputStream in = new ClassPathResource("app-info.properties").getInputStream()) {
            p.load(in);
        } catch (IOException e) {
            // leave it empty: the About button then keeps its plain title
        }
        return Map.of("version", value(p, "version", "dev"), "published", value(p, "published", ""));
    }

    private static String value(Properties p, String key, String fallback) {
        String v = p.getProperty(key, "").trim();
        return v.isEmpty() || v.startsWith("@") ? fallback : v;   // "@key@" = not filtered
    }
}

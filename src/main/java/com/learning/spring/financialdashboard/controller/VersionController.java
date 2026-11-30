package com.learning.spring.financialdashboard.controller;

import java.io.IOException;
import java.io.InputStream;
import java.util.Map;
import java.util.Properties;

import org.springframework.core.io.ClassPathResource;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Which version of the application this is (the number in gradle.properties, copied into app-info.properties at build time). */
@RestController
@RequestMapping("/api/version")
public class VersionController {

    private final String version = read();

    @GetMapping
    public Map<String, String> get() {
        return Map.of("version", version);
    }

    private static String read() {
        try (InputStream in = new ClassPathResource("app-info.properties").getInputStream()) {
            Properties p = new Properties();
            p.load(in);
            String v = p.getProperty("version", "").trim();
            return v.isEmpty() || v.startsWith("@") ? "dev" : v;   // "@version@" = not filtered (run from an IDE)
        } catch (IOException e) {
            return "dev";
        }
    }
}

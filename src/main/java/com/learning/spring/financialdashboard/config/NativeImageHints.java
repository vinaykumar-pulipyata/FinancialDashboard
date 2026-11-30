package com.learning.spring.financialdashboard.config;

import org.springframework.aot.hint.MemberCategory;
import org.springframework.aot.hint.RuntimeHints;
import org.springframework.aot.hint.RuntimeHintsRegistrar;
import org.springframework.aot.hint.TypeReference;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;

import java.io.IOException;

/**
 * Extra hints for the GraalVM native build (used only while the native image is made; the normal JVM run ignores this class).
 *
 * <p>Hibernate writes its log messages through JBoss Logging interfaces such as {@code JpaLogger}. JBoss Logging finds the class that implements
 * each one by its name ({@code JpaLogger_$logger}) with a plain {@code Class.forName}, which a native image cannot do for a class nobody
 * declared. So every {@code *_$logger} class of Hibernate is declared here, found by scanning the jar while the build runs.
 *
 * <p>Jackson also builds the <em>array</em> class of a type it meets inside a response record (for example {@code StatPoint[]}), by reflection.
 * A native image only allows that for array classes that were declared, and Spring declares the record itself but not its array. So the
 * array class of every class of this application is declared too.
 */
public class NativeImageHints implements RuntimeHintsRegistrar {

    @Override
    public void registerHints(RuntimeHints hints, ClassLoader classLoader) {
        hints.resources().registerPattern("app-info.properties");   // the version shown in the header
        try {
            PathMatchingResourcePatternResolver resolver = new PathMatchingResourcePatternResolver(classLoader);
            for (Resource resource : resolver.getResources("classpath*:org/hibernate/**/*_$logger.class")) {
                String path = resource.getURL().toString();
                int at = path.lastIndexOf("!/") >= 0 ? path.lastIndexOf("!/") + 2 : path.indexOf("org/hibernate/");   // inside a jar: after the "!/"
                String name = path.substring(at, path.length() - ".class".length()).replace('/', '.');
                hints.reflection().registerType(TypeReference.of(name),
                        MemberCategory.INVOKE_DECLARED_CONSTRUCTORS, MemberCategory.INVOKE_DECLARED_METHODS);
            }
        } catch (IOException e) {
            throw new IllegalStateException("Could not scan for Hibernate's logger classes", e);
        }
        registerArraysOfOwnClasses(hints, classLoader);
    }

    private static final String OWN_PACKAGE = "com.learning.spring.financialdashboard.";

    /** Declares {@code X[]} for every class X of this application (records, services' nested records, entities), so Jackson can create it. */
    private void registerArraysOfOwnClasses(RuntimeHints hints, ClassLoader classLoader) {
        try {
            PathMatchingResourcePatternResolver resolver = new PathMatchingResourcePatternResolver(classLoader);
            for (Resource resource : resolver.getResources("classpath*:com/learning/spring/financialdashboard/**/*.class")) {
                String url = resource.getURL().toString();
                int at = url.indexOf("com/learning/spring/financialdashboard/");
                if (at < 0) {
                    continue;
                }
                String name = url.substring(at, url.length() - ".class".length()).replace('/', '.');
                String simple = name.substring(OWN_PACKAGE.length());
                if (simple.contains("package-info") || simple.contains("__") || simple.contains("$$") || simple.matches(".*\\$\\d+.*")) {
                    continue;   // generated or anonymous classes
                }
                try {
                    Class<?> type = Class.forName(name, false, classLoader);
                    hints.reflection().registerType(TypeReference.of(java.lang.reflect.Array.newInstance(type, 0).getClass()));
                } catch (ClassNotFoundException | LinkageError e) {
                    // a class that cannot be loaded here has no array to declare
                }
            }
        } catch (IOException e) {
            throw new IllegalStateException("Could not scan this application's classes", e);
        }
    }
}

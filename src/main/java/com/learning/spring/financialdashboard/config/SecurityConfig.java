package com.learning.spring.financialdashboard.config;

import com.learning.spring.financialdashboard.service.CredentialService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.intercept.AuthorizationFilter;
import org.springframework.security.web.authentication.www.BasicAuthenticationEntryPoint;
import org.springframework.security.web.authentication.www.BasicAuthenticationFilter;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.util.matcher.RequestMatcher;

/**
 * One user, HTTP Basic. The dashboard has its own login page: the page and its scripts are public (they hold no data), the
 * page asks for the password and then sends it as a Basic login with every call to /api, which is where the data is. A call
 * from the dashboard that is refused gets a plain 401 with no WWW-Authenticate header, so the browser never shows its own
 * prompt over the page; any other client (curl, the demo-data script) still gets the usual Basic challenge. The password
 * is set in the app on first run and kept as a BCrypt hash in the database (see CredentialService). While no password
 * exists everything is open so the dashboard can ask for one.
 */
@Configuration
public class SecurityConfig {

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http, CredentialService credentials, LoginThrottle throttle,
                                            @Value("${app.host:finance.localhost}") String appHost) throws Exception {
        RequestMatcher noPasswordYet = request -> !credentials.isSet();
        RequestMatcher thePage = request -> !request.getRequestURI().startsWith("/api/");   // Dashboard.html, css, js, fonts: no data in them
        AuthenticationEntryPoint refusal = refusal();
        http
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(noPasswordYet).permitAll()
                .requestMatchers(thePage).permitAll()
                .requestMatchers("/api/auth/status").permitAll()   // the login page asks whether a password exists, and whether the login sent is right
                .anyRequest().authenticated())
            .httpBasic(basic -> basic.authenticationEntryPoint(refusal))
            .exceptionHandling(e -> e.authenticationEntryPoint(refusal))
            // Requests for any other Host (DNS rebinding) and password guessing during a lock-out never reach the rules below.
            .addFilterBefore(new AllowedHostFilter(appHost), BasicAuthenticationFilter.class)
            .addFilterBefore(new LoginThrottleFilter(throttle), BasicAuthenticationFilter.class)
            .addFilterBefore(new NoPasswordYetFilter(credentials), BasicAuthenticationFilter.class)
            // A change must say it comes from the dashboard: another site's page cannot add this header.
            .addFilterAfter(new RequireClientHeaderFilter(), AuthorizationFilter.class)
            // The Daily Calendar Notes are sealed with a key made from the password, which arrives with every request.
            .addFilterAfter(new DiaryKeyFilter(), AuthorizationFilter.class)
            // Stateless Basic auth with no cookie session, and the app only listens on localhost. The built-in CSRF check
            // needs a cookie session, so cross-site requests are stopped by RequireClientHeaderFilter instead.
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .csrf(AbstractHttpConfigurer::disable);
        return http.build();
    }

    /**
     * A refused call from the dashboard (it always sends X-Requested-With: FinancialDashboard) is answered 401 with a JSON message
     * and no WWW-Authenticate header, which is what makes a browser open its own sign-in box; the page shows its login page instead.
     */
    static AuthenticationEntryPoint refusal() {
        BasicAuthenticationEntryPoint basic = new BasicAuthenticationEntryPoint();
        basic.setRealmName("Financial Dashboard");
        return (request, response, exception) -> {
            if (RequireClientHeaderFilter.VALUE.equals(request.getHeader(RequireClientHeaderFilter.HEADER))) {
                response.setStatus(401);
                response.setContentType("application/json");
                response.setCharacterEncoding("UTF-8");
                boolean triedOne = request.getHeader("Authorization") != null;
                response.getWriter().write(triedOne ? "{\"error\":\"That password is not right\"}" : "{\"error\":\"Sign in with your password\"}");
            } else {
                basic.commence(request, response, exception);
            }
        };
    }

    @Bean
    static PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    /** Reads the hash on every login, so a changed or reset password takes effect at once. */
    @Bean
    UserDetailsService userDetailsService(CredentialService credentials) {
        return username -> credentials.hash()
            .filter(hash -> CredentialService.USERNAME.equals(username))
            .map(hash -> User.withUsername(CredentialService.USERNAME).password(hash).roles("USER").build())
            .orElseThrow(() -> new UsernameNotFoundException("Unknown user"));
    }
}

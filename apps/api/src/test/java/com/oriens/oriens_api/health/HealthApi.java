package com.oriens.oriens_api.health;

import java.util.Arrays;
import java.util.stream.Collectors;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.repository.UserRepository;
import com.oriens.oriens_api.support.SignedIn;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** Calls to the Health routes, with a clock that the tests move from day to day. */
record HealthApi(MockMvc mvc, ObjectMapper json, UserRepository users, Today today) {
    static final String PROFILE = "/api/v1/health/profile";
    static final String WEIGHTS = "/api/v1/health/weights";
    static final String EXERCISES = "/api/v1/health/exercises";
    static final String CUSTOM = EXERCISES + "/custom";
    static final String ROUTINES = "/api/v1/health/workouts/routines";
    static final String SESSIONS = "/api/v1/health/workouts/sessions";
    static final String FOODS = "/api/v1/health/foods";
    static final String CUSTOM_FOODS = FOODS + "/custom";
    static final String MEALS = "/api/v1/health/meals";
    static final String DIET = "/api/v1/health/diet";
    static final String PLANS = DIET + "/plans";

    /** An account with the request it signs. */
    record Account(Long id, RequestPostProcessor session) {}

    @TestConfiguration
    @Import(HealthApi.class)
    static class Setup {
        @Bean @Primary Today today() { return new Today(); }
    }

    /** In UTC like a server, so the product's day must come from its own zone. */
    static class Today extends Clock {
        private volatile Instant now = Instant.parse("2026-12-25T15:00:00Z");

        void set(String instant) { now = Instant.parse(instant); }

        /** Noon in America/Recife. */
        void setDay(String day) { set(day + "T15:00:00Z"); }

        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return Clock.fixed(now, zone); }
        @Override public Instant instant() { return now; }
    }

    Account account() {
        User user = new User();
        user.setName("Pessoa");
        user.setEmail(UUID.randomUUID() + "@example.invalid");
        user.setPassword("synthetic");
        user = users.save(user);
        return new Account(user.getId(), SignedIn.as(user.getEmail(), "USER"));
    }

    JsonNode profile(Account as) throws Exception { return ok(get(PROFILE), null, as); }

    JsonNode save(Account as, long version, String body) throws Exception {
        return ok(put(PROFILE).header("If-Match", match(version)), body, as);
    }

    JsonNode weights(Account as) throws Exception { return ok(get(WEIGHTS), null, as); }

    JsonNode weigh(Account as, String kg) throws Exception { return created("{\"weightKg\":" + kg + "}", as); }

    JsonNode weigh(Account as, String kg, String day) throws Exception {
        return created("{\"weightKg\":" + kg + ",\"weighedOn\":\"" + day + "\"}", as);
    }

    JsonNode created(String body, Account as) throws Exception {
        return create(WEIGHTS, body, as);
    }

    MockHttpServletResponse post(String key, String body, Account as) throws Exception { return post(WEIGHTS, key, body, as); }

    MockHttpServletResponse post(String path, String key, String body, Account as) throws Exception {
        return send(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post(path).header("Idempotency-Key", key), body, as);
    }

    JsonNode create(String path, String body, Account as) throws Exception {
        MockHttpServletResponse response = post(path, UUID.randomUUID().toString(), body, as);
        assertThat(response.getStatus()).as(text(response)).isEqualTo(201);
        return read(response);
    }

    /** The id of an exercise of the catalogue that the search finds first. */
    long catalog(String name) throws Exception {
        return ok(get(EXERCISES).param("q", name), null, account()).path("content").get(0).path("id").asLong();
    }

    /** Starts a session: "{}" for a free one. */
    JsonNode start(Account as, String body) throws Exception { return create(SESSIONS, body, as); }

    /** Starts a free session with these exercises, each "SOURCE id", with three planned sets of ten. */
    JsonNode free(Account as, String... exercises) throws Exception {
        return create(at(start(as, "{}")) + "/exercises", choices(exercises), as);
    }

    static String choices(String... exercises) {
        return "{\"exercises\":[" + Arrays.stream(exercises).map(HealthApi::choice).collect(Collectors.joining(",")) + "]}";
    }

    static String choice(String exercise) {
        return "{\"source\":\"" + exercise.split(" ")[0] + "\",\"id\":" + exercise.split(" ")[1] + "}";
    }

    static String at(JsonNode session) { return SESSIONS + "/" + session.path("id").asLong(); }

    static MockHttpServletRequestBuilder write(JsonNode session, JsonNode set) {
        return put(at(session) + "/sets/" + set.path("id").asLong()).header("If-Match", match(set.path("version").asLong()));
    }

    /** Marks the set of an exercise as done. */
    JsonNode did(Account as, JsonNode session, int exercise, int set, String kg, int reps) throws Exception {
        return ok(write(session, session.path("exercises").get(exercise).path("sets").get(set)), done("WORKING", kg, reps), as);
    }

    static String done(String type, String kg, int reps) {
        return "{\"type\":\"" + type + "\",\"weightKg\":" + kg + ",\"reps\":" + reps + ",\"done\":true}";
    }

    /** A routine with a single workout, of exercises made by {@link #planned(String, int, int, int, String)}. */
    static String routineOf(String... exercises) {
        return "{\"name\":\"Ficha\",\"mode\":\"SEQUENTIAL\",\"workouts\":[{\"name\":\"Treino\",\"exercises\":[" + String.join(",", exercises) + "]}]}";
    }

    /** {@code methods} has the progression, the drop sets and the superset, with single quotes: "'superset':1". Empty for none. */
    static String planned(String exercise, int sets, int repsMin, int repsMax, String methods) {
        return "{\"exercise\":" + choice(exercise) + ",\"sets\":" + sets + ",\"repsMin\":" + repsMin + ",\"repsMax\":" + repsMax
            + (methods.isEmpty() ? "" : "," + methods.replace('\'', '"')) + "}";
    }

    /** Starts the only workout of the routine. */
    JsonNode startOf(Account as, JsonNode routine) throws Exception { return start(as, "{\"workoutId\":" + routine.at("/workouts/0/id") + "}"); }

    /** A change in the exercises of a session, with its version of now. */
    JsonNode now(Account as, JsonNode session, AbstractMockHttpServletRequestBuilder<?> request, String body) throws Exception {
        return ok(request.header("If-Match", match(session(as, session).path("version").asLong())), body, as);
    }

    JsonNode session(Account as, JsonNode session) throws Exception { return ok(get(at(session)), null, as); }

    /** Ends the session with its version of now. */
    JsonNode finish(Account as, JsonNode session) throws Exception {
        String version = match(session(as, session).path("version").asLong());
        return ok(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post(at(session) + "/finish").header("If-Match", version), null, as);
    }

    /** A custom exercise with only the required fields. */
    JsonNode exercise(Account as, String name, String muscle, String equipment) throws Exception {
        return exercise(as, "{\"name\":\"" + name + "\",\"primaryMuscle\":\"" + muscle + "\",\"equipment\":\"" + equipment + "\"}");
    }

    JsonNode exercise(Account as, String body) throws Exception {
        return create(CUSTOM, body, as);
    }

    /** A food of the person, with 100 kcal in each "1 unidade" and no other value. */
    JsonNode food(Account as, String name) throws Exception {
        return create(CUSTOM_FOODS, food(name, "1 unidade", "100"), as);
    }

    static String food(String name, String portion, String kcal) {
        return "{\"name\":\"" + name + "\",\"portion\":\"" + portion + "\",\"nutrition\":{\"kcal\":" + kcal + "}}";
    }

    /** A meal of these items, each made by {@link #item}. */
    static String meal(String name, String... items) {
        return "{\"name\":\"" + name + "\",\"items\":[" + String.join(",", items) + "]}";
    }

    /** Without a portion, the quantity is in grams or millilitres. */
    static String item(String source, long food, String quantity, String portion) {
        return "{\"source\":\"" + source + "\",\"foodId\":" + food + ",\"quantity\":" + quantity + (portion == null ? "}" : ",\"portion\":\"" + portion + "\"}");
    }

    /** A food of the person with only these kcal, chosen for a plan or a day. */
    String portionOf(Account as, String name, String kcal) throws Exception {
        return choice("CUSTOM", create(CUSTOM_FOODS, food(name, "1 unidade", kcal), as).path("id").asLong(), "1", "1 unidade");
    }

    /** An item to choose for a plan or a day. Without a portion, the quantity is in grams, millilitres or whole meals. */
    static String choice(String source, long origin, String quantity, String portion) {
        return "{\"source\":\"" + source + "\",\"originId\":" + origin + ",\"quantity\":" + quantity + (portion == null ? "}" : ",\"portion\":\"" + portion + "\"}");
    }

    /** A plan with these meals, each made by {@link #planned}. */
    static String plan(String name, String weekdays, String... meals) {
        return "{\"name\":\"" + name + "\",\"weekdays\":[" + weekdays + "],\"meals\":[" + String.join(",", meals) + "]}";
    }

    static String planned(String meal, String... items) {
        return "{\"meal\":\"" + meal + "\",\"items\":[" + String.join(",", items) + "]}";
    }

    JsonNode day(Account as, String date) throws Exception { return ok(get(DIET + "/days/" + date), null, as); }

    static JsonNode mealOf(JsonNode day, String meal) {
        return day.path("meals").valueStream().filter(row -> row.path("meal").asString().equals(meal)).findFirst().orElseThrow();
    }

    /** Answers a meal with its version of now. */
    JsonNode answer(Account as, String date, String meal, String status) throws Exception {
        return ok(put(DIET + "/days/" + date + "/meals/" + meal + "/status").header("If-Match", match(mealOf(day(as, date), meal).path("version").asLong())),
            "{\"status\":\"" + status + "\"}", as);
    }

    /** Puts one more item in a meal and answers the day. */
    JsonNode eat(Account as, String date, String meal, String item) throws Exception {
        return create(DIET + "/days/" + date + "/meals/" + meal + "/items", item, as);
    }

    JsonNode ok(AbstractMockHttpServletRequestBuilder<?> request, String body, Account as) throws Exception {
        MockHttpServletResponse response = send(request, body, as);
        assertThat(response.getStatus()).as(text(response)).isEqualTo(200);
        return read(response);
    }

    /** The code of the refusal, with its status and field: "422 PACE_TOO_FAST weeklyPaceKg". */
    String refusal(AbstractMockHttpServletRequestBuilder<?> request, String body, Account as) throws Exception {
        MockHttpServletResponse response = send(request, body, as);
        JsonNode problem = read(response);
        String field = problem.path("errors").path(0).path("field").asString("");
        return (response.getStatus() + " " + problem.path("code").asString("") + " " + field).strip();
    }

    MockHttpServletResponse send(AbstractMockHttpServletRequestBuilder<?> request, String body, Account as) throws Exception {
        if (body != null) request.contentType("application/json").content(body);
        return mvc.perform(request.with(as.session())).andReturn().getResponse();
    }

    JsonNode read(MockHttpServletResponse response) throws Exception { return json.readTree(text(response)); }

    static String text(MockHttpServletResponse response) throws Exception { return response.getContentAsString(StandardCharsets.UTF_8); }

    static String match(long version) { return "\"" + version + "\""; }
}

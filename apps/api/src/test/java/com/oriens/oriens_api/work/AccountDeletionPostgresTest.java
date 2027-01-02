package com.oriens.oriens_api.work;

import com.oriens.oriens_api.entity.User;
import com.oriens.oriens_api.health.application.ExercisePhotoFiles;
import com.oriens.oriens_api.health.application.MealPhotoFiles;
import com.oriens.oriens_api.repository.UserRepository;
import com.oriens.oriens_api.service.FileStorageProjectService;
import com.oriens.oriens_api.service.FileStorageService;
import com.oriens.oriens_api.service.PictureDeletions;
import com.oriens.oriens_api.service.TaskAttachmentService;
import com.oriens.oriens_api.support.HttpLogin;
import com.oriens.oriens_api.support.PostgresTest;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.reset;

/** Oriens #206: DELETE /user/{id} leaves nothing of the account behind, over the real schema, sessions and disk. */
@PostgresTest
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
    "ORIENS_ATTACHMENT_SIGNING_SECRET=synthetic-attachment-signing-key-0123456789-abcdefghijklmnopqrstuvwxyz",
    "management.server.port=0"
})
class AccountDeletionPostgresTest {
    /** Tables without account data. A new table goes here, or into populate() and, unless it cascades, AccountDeletion. */
    static final Set<String> NOT_OWNED = Set.of("flyway_schema_history", "shedlock", "statistics_coverage", "mcp_rate_windows",
        "picture_deletions", "media_item", "media_external_ref", "anime_season_slice", "anime_series_movie",
        "health_exercise_catalog", "health_exercise_photo", "health_food_catalog", "health_food_open_food_facts", "health_meal_photo");
    static final String PASSWORD = "synthetic-password";
    @TempDir static Path disk;

    @DynamicPropertySource
    static void uploads(DynamicPropertyRegistry properties) {
        properties.add("file.upload-dir", () -> disk.resolve("profile").toString());
        properties.add("file.upload-project-dir", () -> disk.resolve("project").toString());
        properties.add("file.upload-task-dir", () -> disk.resolve("tasks").toString());
        properties.add("file.upload-exercise-dir", () -> disk.resolve("exercises").toString());
        properties.add("file.upload-meal-dir", () -> disk.resolve("meals").toString());
    }

    @LocalServerPort int port;
    @Autowired JdbcTemplate db;
    @Autowired UserRepository users;
    @Autowired TransactionTemplate tx;
    @Autowired TaskAttachmentService attachments;
    @Autowired PictureDeletions pictures;
    @Autowired ExercisePhotoFiles exercisePhotos;
    @Autowired MealPhotoFiles mealPhotos;
    @MockitoSpyBean FileStorageService profileFiles;
    @MockitoSpyBean FileStorageProjectService projectFiles;
    private final HttpClient http = HttpClient.newHttpClient();

    @AfterEach
    void dropProbe() {
        db.execute("drop table if exists account_deletion_probe");
    }

    // Regression: the default tags of every new account are ON DELETE RESTRICT, so this answered 409.
    @Test
    void aFreshlyRegisteredAccountCanBeDeleted() throws Exception {
        long id = register();
        assertThat(db.queryForObject("select count(*) from tags where user_id = ?", Long.class, id)).isPositive();

        assertThat(delete(id, signIn(id)).statusCode()).isEqualTo(204);

        assertThat(users.findById(id)).isEmpty();
    }

    @Test
    void deletingAnAccountRemovesItsRowsInEveryTableAndNothingElse() throws Exception {
        long media = id("insert into media_item(type,title,fetched_at,created_at) values('BOOK','Livro',now(),now())");
        long other = register();
        populate(other, media);
        signIn(other);
        Map<String, String> before = contents();

        long id = register();
        populate(id, media);
        HttpLogin phone = signIn(id), laptop = signIn(id);
        Map<String, String> full = contents();
        assertThat(full.keySet()).allSatisfy(table ->
            assertThat(full.get(table)).as("populate() must add a row to %s, or NOT_OWNED must list it", table).isNotEqualTo(before.get(table)));

        HttpResponse<String> deleted = delete(id, phone);
        attachments.cleanup();

        assertThat(deleted.statusCode()).isEqualTo(204);
        assertThat(deleted.headers().allValues("Set-Cookie")).anyMatch(cookie -> cookie.contains("SESSION=;") && cookie.contains("Max-Age=0"));
        assertThat(contents()).isEqualTo(before);
        for (HttpLogin device : List.of(phone, laptop)) assertThat(send("GET", "/api/v1/auth/me", device, null).statusCode()).isEqualTo(401);
    }

    @Test
    void anotherUserGetsNotFoundAndDeletesNothing() throws Exception {
        long id = register();
        HttpLogin stranger = signIn(register());
        picture("profile", id + "_a.png");
        Map<String, String> before = contents();

        assertThat(delete(id, stranger).statusCode()).isEqualTo(404);
        assertThat(delete(id + 10_000, stranger).statusCode()).isEqualTo(404);

        // The stranger's own session records the access.
        assertThat(withoutSessions(contents())).isEqualTo(withoutSessions(before));
        assertThat(disk.resolve("profile").resolve(id + "_a.png")).exists();
    }

    /** A table the deletion does not know about: the guard above names it, and the deletion undoes itself. */
    @Test
    void aFailureHalfwayLeavesTheWholeAccountAndItsFiles() throws Exception {
        long media = id("insert into media_item(type,title,fetched_at,created_at) values('BOOK','Livro',now(),now())");
        long id = register();
        populate(id, media);
        picture("profile", id + "_a.png");
        HttpLogin login = signIn(id);
        db.execute("create table account_deletion_probe (user_id bigint not null references users(id) on delete restrict)");
        assertThat(contents()).containsKey("account_deletion_probe");
        db.update("insert into account_deletion_probe values (?)", id);
        Map<String, String> before = contents();

        assertThat(delete(id, login).statusCode()).isEqualTo(409);

        assertThat(withoutSessions(contents())).isEqualTo(withoutSessions(before));
        assertThat(pendingOf(id)).isZero();
        assertThat(disk.resolve("profile").resolve(id + "_a.png")).exists();
        assertThat(send("GET", "/api/v1/auth/me", login, null).statusCode()).isEqualTo(200);
    }

    @Test
    void picturesOfTheAccountLeaveTheDiskAndLookalikesStay() throws Exception {
        long id = register();
        long project = project(id), removedProject = 900_000_000L + id;
        db.update("insert into creation_receipts(user_id,operation,idempotency_key,payload_sha256,resource_id,response_status,response_body,"
            + "resource_version,created_at,expires_at) values(?,'project:create',gen_random_uuid(),repeat('a',64),?,201,'{}',0,now(),now()+interval '2 days')", id, removedProject);
        List<Path> gone = List.of(picture("profile", id + "_old.png"), picture("profile", id + "_new.webp"),
            picture("project", project + "_cover.png"), picture("project", removedProject + "_cover.png"));
        Path target = picture("tasks", "link-target.png");
        Path link = Files.createSymbolicLink(disk.resolve("profile").resolve(id + "_link.png"), target);
        List<Path> kept = List.of(picture("profile", id + "1_a.png"), picture("profile", "1" + id + "_a.png"), picture("profile", id + ".png"),
            picture("project", project + "1_a.png"), target, link);

        assertThat(delete(id, signIn(id)).statusCode()).isEqualTo(204);

        assertThat(gone).noneMatch(Files::exists);
        assertThat(kept).allMatch(Files::exists);
    }

    @Test
    void aDiskFailureKeepsTheRequestForTheJobWhichAlsoCatchesLateUploads() throws Exception {
        long id = register();
        Path avatar = picture("profile", id + "_a.png");
        doThrow(new IOException("simulated")).when(profileFiles).deleteAllOf(anyLong());

        assertThat(delete(id, signIn(id)).statusCode()).isEqualTo(204);
        assertThat(avatar).exists();
        assertThatThrownBy(pictures::retry).isInstanceOf(IllegalStateException.class);
        assertThat(pendingOf(id)).isEqualTo(1);

        reset(profileFiles);
        pictures.retry();
        assertThat(avatar).doesNotExist();
        assertThat(pendingOf(id)).as("an upload may still be under way").isEqualTo(1);

        Path late = picture("profile", id + "_late.png");
        db.update("update picture_deletions set requested_at = requested_at - interval '11 minutes' where owner_id = ?", id);
        pictures.retry();
        assertThat(late).doesNotExist();
        assertThat(pendingOf(id)).isZero();
    }

    /** Over a real server, as only it parses a multipart PUT. The cleanup spares the photos of the other accounts. */
    @Test
    void thePhotosOfTheCustomExercisesLeaveTheDiskInTheCleanup() throws Exception {
        long id = register(), other = register();
        HttpLogin login = signIn(id);
        List<Path> gone = List.of(exercisePhoto(login, "START"), exercisePhoto(login, "END"));
        Path kept = exercisePhoto(signIn(other), "START");
        db.update("update health_exercise_photo set created_at = created_at - interval '11 minutes'");

        assertThat(delete(id, login).statusCode()).isEqualTo(204);
        assertThat(gone).as("the record outlives the account").allMatch(Files::exists);
        exercisePhotos.cleanup();

        assertThat(gone).noneMatch(Files::exists);
        assertThat(kept).exists();
        assertThat(db.queryForList("select cast(id as text) from health_exercise_photo", String.class)).containsExactly(kept.getFileName().toString());
    }

    @Test
    void thePhotosOfTheSavedMealsLeaveTheDiskInTheCleanup() throws Exception {
        long id = register(), other = register();
        HttpLogin login = signIn(id);
        Path gone = mealPhoto(login), kept = mealPhoto(signIn(other));
        db.update("update health_meal_photo set created_at = created_at - interval '11 minutes'");

        assertThat(delete(id, login).statusCode()).isEqualTo(204);
        assertThat(gone).as("the record outlives the account").exists();
        mealPhotos.cleanup();

        assertThat(gone).doesNotExist();
        assertThat(kept).exists();
        assertThat(db.queryForList("select cast(id as text) from health_meal_photo", String.class)).containsExactly(kept.getFileName().toString());
    }

    private Path mealPhoto(HttpLogin login) throws Exception {
        long rice = db.queryForObject("select id from health_food_catalog where source_id = 3", Long.class);
        var created = send("POST", "/api/v1/health/meals", login, "{\"name\":\"M\",\"items\":[{\"source\":\"TACO\",\"foodId\":" + rice + ",\"quantity\":100}]}");
        assertThat(created.statusCode()).as(created.body()).isEqualTo(201);
        return disk.resolve("meals").resolve(photo(login, "/api/v1/health/meals/" + created.body().replaceFirst("(?s).*?\"id\":(\\d+).*", "$1") + "/photo"));
    }

    private Path exercisePhoto(HttpLogin login, String position) throws Exception {
        var created = send("POST", "/api/v1/health/exercises/custom", login, "{\"name\":\"E\",\"primaryMuscle\":\"CHEST\",\"equipment\":\"BARBELL\"}");
        assertThat(created.statusCode()).isEqualTo(201);
        String path = "/api/v1/health/exercises/custom/" + created.body().replaceFirst("(?s).*?\"id\":(\\d+).*", "$1") + "/photos/" + position;
        return disk.resolve("exercises").resolve(photo(login, path));
    }

    /** Sends a photo and answers its id, which is the name of its file. */
    private String photo(HttpLogin login, String path) throws Exception {
        String part = "--b\r\nContent-Disposition: form-data; name=\"file\"; filename=\"a.jpg\"\r\nContent-Type: image/jpeg\r\n\r\n\u00ff\u00d8\u00ff\r\n--b--\r\n";
        var stored = http.send(login.apply(HttpRequest.newBuilder(URI.create(base() + path))).header("If-Match", "\"0\"")
            .header("Content-Type", "multipart/form-data; boundary=b")
            .PUT(HttpRequest.BodyPublishers.ofString(part, StandardCharsets.ISO_8859_1)).build(), HttpResponse.BodyHandlers.ofString());
        assertThat(stored.statusCode()).as(stored.body()).isEqualTo(200);
        return stored.body().replaceFirst("(?s).*photos/content/([0-9a-f-]{36}).*", "$1");
    }

    /** project_objectives has no foreign key to users, so the deletion must wait for the insert and then see it. */
    @Test
    void deletionWaitsForAChildBeingCreated() throws Exception {
        long id = register();
        long project = project(id);
        HttpLogin login = signIn(id);

        CompletableFuture<HttpResponse<String>> deletion = tx.execute(status -> {
            db.update("insert into project_objectives(project_id,title,position) values(?,'O',0)", project);
            var running = CompletableFuture.supplyAsync(() -> delete(id, login));
            assertThatThrownBy(() -> running.get(1, TimeUnit.SECONDS)).isInstanceOf(java.util.concurrent.TimeoutException.class);
            return running;
        });

        assertThat(deletion.get(20, TimeUnit.SECONDS).statusCode()).isEqualTo(204);
        assertThat(db.queryForObject("select count(*) from project_objectives where project_id = ?", Long.class, project)).isZero();
    }

    @Test
    void creationsRacingTheDeletionLeaveNoOrphan() throws Exception {
        for (int round = 0; round < 8; round++) {
            long id = register();
            HttpLogin login = signIn(id);
            var creations = List.of("/api/v1/project/user/" + id, "/api/v1/task/user/" + id, "/api/v1/project/user/" + id).stream()
                .map(path -> CompletableFuture.supplyAsync(() -> send("POST", path, login, "{\"title\":\"Corrida\"" + (path.startsWith("/api/v1/project") ? ",\"mode\":\"DEVELOPMENT\"}" : "}")))).toList();
            var weighing = CompletableFuture.supplyAsync(() -> send("POST", "/api/v1/health/weights", login, "{\"weightKg\":80}"));
            var exercise = CompletableFuture.supplyAsync(() -> send("POST", "/api/v1/health/exercises/custom", login,
                "{\"name\":\"E\",\"primaryMuscle\":\"CHEST\",\"equipment\":\"BARBELL\"}"));
            var session = CompletableFuture.supplyAsync(() -> send("POST", "/api/v1/health/workouts/sessions", login, "{}"));
            var food = CompletableFuture.supplyAsync(() -> send("POST", "/api/v1/health/foods/custom", login,
                "{\"name\":\"A\",\"portion\":\"1\",\"nutrition\":{\"kcal\":1}}"));
            var plan = CompletableFuture.supplyAsync(() -> send("POST", "/api/v1/health/diet/plans", login, "{\"name\":\"C\",\"weekdays\":[1],\"meals\":[]}"));
            var meal = CompletableFuture.supplyAsync(() -> send("POST", "/api/v1/health/diet/days/2026-12-01/meals/LUNCH/items", login,
                "{\"source\":\"QUICK\",\"nutrition\":{\"kcal\":1}}"));
            var water = CompletableFuture.supplyAsync(() -> send("POST", "/api/v1/health/diet/days/2026-12-01/water", login, "{\"amountMl\":250}"));
            var deletion = CompletableFuture.supplyAsync(() -> delete(id, login));

            assertThat(deletion.get(20, TimeUnit.SECONDS).statusCode()).isEqualTo(204);
            for (var diet : List.of(plan, meal, water)) assertThat(diet.get(20, TimeUnit.SECONDS).statusCode()).isIn(201, 401, 404, 409);
            assertThat(food.get(20, TimeUnit.SECONDS).statusCode()).isIn(201, 401, 404, 409);
            assertThat(session.get(20, TimeUnit.SECONDS).statusCode()).isIn(201, 401, 404, 409);
            assertThat(weighing.get(20, TimeUnit.SECONDS).statusCode()).isIn(201, 401, 404, 409);
            assertThat(exercise.get(20, TimeUnit.SECONDS).statusCode()).isIn(201, 401, 404, 409);
            for (var creation : creations) assertThat(creation.get(20, TimeUnit.SECONDS).statusCode()).isIn(201, 401, 404, 409);
            assertThat(users.findById(id)).isEmpty();
            for (String table : List.of("project", "tasks", "health_weight_log", "health_custom_exercise", "health_workout_session", "health_food_custom",
                "health_meal_plan", "health_meal_day", "health_nutrition_entry", "health_water_log", "creation_receipts"))
                assertThat(db.queryForObject("select count(*) from " + table + " where user_id = ?", Long.class, id)).isZero();
        }
    }

    @Test
    void aStaleSaveDoesNotBringTheAccountBack() throws Exception {
        long id = register();
        User stale = users.findById(id).orElseThrow();
        assertThat(delete(id, signIn(id)).statusCode()).isEqualTo(204);

        stale.setProfileImageUrl("https://example.invalid/late.png");
        assertThatThrownBy(() -> users.save(stale)).isInstanceOf(org.springframework.dao.OptimisticLockingFailureException.class);

        assertThat(users.findByEmail(stale.getEmail())).isEmpty();
    }

    /** One row of the account in every table with account data, with the links that make the order matter. */
    private void populate(long u, long media) {
        long p = project(u);
        long c = id("insert into project_columns(project_id,name,kind,position) values(?,'B','BACKLOG',0) returning id", p);
        long d = id("insert into project_columns(project_id,name,kind,position) values(?,'D','CONCLUDED',1) returning id", p);
        db.update("update project set default_pending_column_id=?,default_completed_column_id=? where id=?", c, d, p);
        long o = id("insert into project_objectives(project_id,title,position) values(?,'O',0) returning id", p);
        db.update("insert into project_activity(project_id,kind,occurred_at) values(?,'X',now())", p);
        long g = id("insert into goals(user_id,title,status,position) values(?,'G','PENDING',0) returning id", u);
        long m = id("insert into goal_milestones(goal_id,user_id,title,status,position) values(?,?,'M','PENDING',0) returning id", g, u);
        long t = id("insert into tasks(user_id,project_id,objective_id,column_id,position,title,status,created_at,milestone_id) "
            + "values(?,?,?,?,0,'T','BACKLOG',now(),?) returning id", u, p, o, c, m);
        long l = id("insert into task_labels(user_id,name,color) values(?,'L','RED') returning id", u);
        db.update("insert into task_label_assignments(task_id,label_id,user_id) values(?,?,?)", t, l, u);
        db.update("insert into task_attachments(id,task_id,user_id,kind,content_type,bytes) values(gen_random_uuid(),?,?,'image','image/png',1)", t, u);
        db.update("insert into work_recent_visits(user_id,task_id,visited_at) values(?,?,now())", u, t);
        db.update("insert into work_quick_links(user_id,name,url,created_at) values(?,'L','https://example.invalid',now())", u);

        long h = id("insert into habits(user_id,name,created_on,start_date,goal_id,milestone_id) values(?,'H',current_date,current_date,?,?) returning id", u, g, m);
        db.update("insert into habit_schedules(habit_id,user_id,start_date,weekdays) values(?,?,current_date,127)", h, u);
        db.update("insert into habit_pauses(habit_id,user_id,start_date,end_date) values(?,?,current_date,current_date)", h, u);
        db.update("insert into habit_executions(habit_id,user_id,execution_date) values(?,?,current_date)", h, u);

        long tag = db.queryForObject("select min(id) from tags where user_id=?", Long.class, u);
        String entry = "insert into financial_entry(user_id,amount,entry_date,description,created_at,tag_id,is_recurring,parent_entry_id) "
            + "values(?,1,current_date+?,'F',now(),?,false,?) returning id";
        long parent = id(entry, u, 0, tag, null), child = id(entry, u, 1, tag, parent);
        db.update("insert into financial_occurrences(parent_entry_id,entry_date,entry_id) values(?,current_date+1,?)", parent, child);
        long i = id("insert into investments(user_id,name,asset_class,created_at) values(?,'I','STOCKS',now()) returning id", u);
        db.update("insert into investment_valuations(user_id,investment_id,valued_on,amount,created_at) values(?,?,current_date,1,now())", u, i);
        db.update("insert into investment_movements(user_id,investment_id,type,amount,occurred_on,entry_id,created_at) values(?,?,'INCOME',1,current_date,?,now())", u, i, parent);

        db.update("insert into notifications(user_id,message,is_read,created_at) values(?,'N',false,now())", u);
        db.update("insert into support_tickets(user_id,subject,message,user_email,status,created_at) values(?,'S','M','a@example.invalid','OPEN',now())", u);
        db.update("insert into creation_receipts(user_id,operation,idempotency_key,payload_sha256,resource_id,response_status,response_body,"
            + "resource_version,created_at,expires_at) values(?,'task:create',gen_random_uuid(),repeat('a',64),?,201,'{}',0,now(),now()+interval '2 days')", u, t);

        UUID k = UUID.randomUUID();
        db.update("insert into mcp_connections(id,user_id,client_id,name,authorized_at,expires_at) values(?,?,'c','n',now(),now()+interval '1 day')", k, u);
        db.update("insert into mcp_connection_scopes(connection_id,scope) values(?,'mcp:context')", k);
        db.update("insert into mcp_connection_projects(connection_id,user_id,project_id) values(?,?,?)", k, u, p);
        db.update("insert into mcp_oauth_authorizations(id,connection_id,encrypted_value,expires_at) values(?,?,'e',now()+interval '1 day')", k.toString(), k);
        db.update("insert into mcp_oauth_token_lookup(token_hash,token_type,authorization_id,expires_at) values(repeat(md5(?),2),'access',?,now()+interval '1 day')", k.toString(), k.toString());
        db.update("insert into mcp_authorization_flows(id,browser_hash,encrypted_request,user_id,expires_at) values(?,repeat('b',64),'e',?,now()+interval '1 day')", k, u);
        db.update("insert into mcp_audit_events(id,user_id,connection_id,action,result,request_id) values(gen_random_uuid(),?,?,'a','ok',gen_random_uuid())", u, k);

        long e = id("insert into library_entry(user_id,media_item_id,last_activity_at,created_at) values(?,?,now(),now()) returning id", u, media);
        long y = id("insert into consumption_cycle(user_id,entry_id,number,status,created_at) values(?,?,1,'IN_PROGRESS',now()) returning id", u, e);
        db.update("insert into consumption_record(user_id,cycle_id,type,occurred_on,created_at) values(?,?,'WATCH',current_date,now())", u, y);
        db.update("insert into cycle_quote(user_id,cycle_id,text,quoted_on,created_at) values(?,?,'Q',current_date,now())", u, y);
        long s = id("insert into collection(user_id,name,created_at,updated_at) values(?,'C',now(),now()) returning id", u);
        db.update("insert into collection_item(user_id,collection_id,entry_id,position,created_at) values(?,?,?,0,now())", u, s, e);

        db.update("insert into health_profile(user_id,invite_seen_at,version) values(?,now(),1)", u);
        db.update("insert into health_weight_log(user_id,weighed_on,weight_kg,note,created_at) values(?,current_date,80.5,'N',now())", u);
        long x = id("insert into health_custom_exercise(user_id,name,primary_muscle,secondary_muscles,equipment,note,start_photo_id,start_photo_type,search_text,created_at) "
            + "values(?,'E','CHEST','[\"TRICEPS\"]','BARBELL','N',gen_random_uuid(),'image/png','e',now()) returning id", u);
        long r = id("insert into health_workout_routine(user_id,name,mode,active,created_at) values(?,'R','SEQUENTIAL',true,now()) returning id", u);
        long w = id("insert into health_routine_workout(user_id,routine_id,position,name,weekdays) values(?,?,0,'W','[]') returning id", u, r);
        db.update("insert into health_routine_exercise(user_id,workout_id,position,custom_exercise_id,sets,reps_min,reps_max) values(?,?,0,?,3,8,10)", u, w, x);
        long n = id("insert into health_workout_session(user_id,routine_workout_id,name,status,started_at) values(?,?,'W','IN_PROGRESS',now()) returning id", u, w);
        long q = id("insert into health_session_exercise(user_id,session_id,position,custom_exercise_id,name,primary_muscle,secondary_muscles,equipment) "
            + "values(?,?,0,?,'E','CHEST','[]','BARBELL') returning id", u, n, x);
        db.update("insert into health_workout_set(user_id,session_exercise_id,position,type,weight_kg,reps,completed_at) values(?,?,0,'WORKING',80,8,now())", u, q);
        db.update("insert into health_exercise_note(user_id,catalog_exercise_id,note,version) values(?,(select min(id) from health_exercise_catalog),'N',1)", u);
        long f = id("insert into health_food_custom(user_id,name,portion,kcal,search_text,created_at,version) values(?,'A','1',1,'a',now(),0) returning id", u);
        long v = id("insert into health_saved_meal(user_id,name,photo_id,photo_type,search_text,created_at,version) "
            + "values(?,'M',gen_random_uuid(),'image/png','m',now(),0) returning id", u);
        db.update("insert into health_saved_meal_item(user_id,meal_id,position,custom_food_id,quantity,portion_name,portion_amount) values(?,?,0,?,1,'1',1)", u, v, f);
        db.update("insert into health_daily_goal(user_id,starts_on,kcal,protein_g,carbs_g,fat_g,fiber_g,water_ml) values(?,current_date,2000,150,200,60,28,2500)", u);
        db.update("insert into health_water_log(user_id,day,amount_ml,created_at) values(?,current_date,250,now())", u);
        long menu = id("insert into health_meal_plan(user_id,name,weekdays,valid_from,created_at) values(?,'C','[1]',current_date,now()) returning id", u);
        db.update("insert into health_meal_plan(user_id,revision_of,name,weekdays,valid_from,valid_until,created_at) values(?,?,'C','[2]',current_date-9,current_date-1,now())", u, menu);
        db.update("insert into health_meal_plan_item(user_id,plan_id,meal,position,source,custom_food_id,name,unit,quantity,kcal,base_kcal,missing,credits) "
            + "values(?,?,'LUNCH',0,'CUSTOM',?,'A','PORTION',1,1,1,'[]','[]')", u, menu, f);
        long lunch = id("insert into health_meal_day(user_id,day,meal,status,adjusted,detached,plan_chosen,plan_id,version) values(?,current_date,'LUNCH','EATEN',true,true,true,?,1) returning id", u, menu);
        db.update("insert into health_nutrition_entry(user_id,meal_day_id,position,source,saved_meal_id,name,unit,quantity,kcal,base_kcal,missing,credits) "
            + "values(?,?,0,'SAVED_MEAL',?,'M','PORTION',1,1,1,'[]','[]')", u, lunch, v);
    }

    /** What every table with account data holds, read from the catalog: a new table shows up here by itself. */
    private Map<String, String> contents() {
        Map<String, String> contents = new TreeMap<>();
        for (String table : db.queryForList("select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE'", String.class))
            if (!NOT_OWNED.contains(table))
                contents.put(table, db.queryForObject("select count(*) || ' ' || coalesce(md5(string_agg(t::text, '|' order by t::text)), '') from " + table + " t", String.class));
        return contents;
    }

    private static Map<String, String> withoutSessions(Map<String, String> contents) {
        contents.keySet().removeIf(table -> table.startsWith("spring_session"));
        return contents;
    }

    private long project(long user) {
        return id("insert into project(user_id,title,mode) values(?,'P','DEVELOPMENT') returning id", user);
    }

    private long id(String sql, Object... arguments) {
        return db.queryForObject(sql.contains("returning") ? sql : sql + " returning id", Long.class, arguments);
    }

    private long pendingOf(long account) {
        return db.queryForObject("select count(*) from picture_deletions where directory = 'PROFILE' and owner_id = ?", Long.class, account);
    }

    private static Path picture(String directory, String name) throws IOException {
        Files.createDirectories(disk.resolve(directory));
        return Files.writeString(disk.resolve(directory).resolve(name), "png");
    }

    private long register() throws Exception {
        db.update("delete from mcp_rate_windows");
        String email = UUID.randomUUID() + "@example.invalid";
        var created = send("POST", "/api/v1/user/register", HttpLogin.anonymous(http, base()),
            "{\"name\":\"Pessoa\",\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}");
        assertThat(created.statusCode()).isEqualTo(201);
        return users.findByEmail(email).orElseThrow().getId();
    }

    private HttpLogin signIn(long id) throws Exception {
        return HttpLogin.signIn(http, base(), users.findById(id).orElseThrow().getEmail(), PASSWORD);
    }

    private HttpResponse<String> delete(long id, HttpLogin login) {
        return send("DELETE", "/api/v1/user/" + id, login, null);
    }

    private HttpResponse<String> send(String method, String path, HttpLogin login, String json) {
        var request = login.apply(HttpRequest.newBuilder(URI.create(base() + path)))
            .method(method, json == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(json));
        if (json != null) request.header("Content-Type", "application/json").header("Idempotency-Key", UUID.randomUUID().toString());
        try {
            return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
        } catch (IOException | InterruptedException e) {
            throw new IllegalStateException(e);
        }
    }

    private String base() {
        return "http://127.0.0.1:" + port;
    }
}

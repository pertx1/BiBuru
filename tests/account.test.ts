import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.DATABASE_TEST_URL;
const d = url ? describe : describe.skip;

d("Borrado de cuenta", () => {
  const db = new Client({ connectionString: url });
  beforeAll(async () => { await db.connect(); });
  afterAll(async () => { await db.end(); });

  it("borrar el usuario elimina todos sus datos (y no toca los de otra persona)", async () => {
    await db.query("truncate auth.users cascade");
    const a = (await db.query("insert into auth.users (email) values ('a@x.com') returning id")).rows[0].id;
    const b = (await db.query("insert into auth.users (email) values ('b@x.com') returning id")).rows[0].id;
    const wsA = (await db.query("select id from workspaces where owner_id=$1", [a])).rows[0].id;
    const wsB = (await db.query("select id from workspaces where owner_id=$1", [b])).rows[0].id;
    for (const [ws, u] of [[wsA, a], [wsB, b]]) {
      const biz = (await db.query("insert into businesses (workspace_id,user_id,name) values ($1,$2,'N') returning id", [ws, u])).rows[0].id;
      await db.query("insert into tasks (workspace_id,user_id,title,business_id) values ($1,$2,'t',$3)", [ws, u, biz]);
      await db.query("insert into notes (workspace_id,user_id,title) values ($1,$2,'n')", [ws, u]);
      await db.query("insert into saved_videos (workspace_id,user_id,source,url) values ($1,$2,'other',$3)", [ws, u, `https://x.test/${u}`]);
      await db.query("insert into integrations (user_id,workspace_id,provider,refresh_token_enc) values ($1,$2,'google','v1.x.y.z')", [u, ws]);
      await db.query("insert into ai_usage (workspace_id,user_id,feature,model) values ($1,$2,'chat','m')", [ws, u]);
    }
    await db.query("delete from auth.users where id=$1", [a]);

    const tables = (await db.query("select distinct table_name from information_schema.columns where table_schema='public' and column_name='workspace_id'")).rows.map((r) => r.table_name as string);
    for (const t of tables) {
      const left = await db.query(`select count(*)::int n from public.${t} where workspace_id=$1`, [wsA]);
      expect(left.rows[0].n, t).toBe(0);
    }
    expect((await db.query("select count(*)::int n from public.workspaces where id=$1", [wsA])).rows[0].n).toBe(0);
    expect((await db.query("select count(*)::int n from public.profiles where user_id=$1", [a])).rows[0].n).toBe(0);
    expect((await db.query("select count(*)::int n from public.tasks where workspace_id=$1", [wsB])).rows[0].n).toBe(1);
    expect((await db.query("select count(*)::int n from public.integrations where user_id=$1", [b])).rows[0].n).toBe(1);
  });

  it("ensure_profile repara una cuenta sin perfil, solo la propia", async () => {
    await db.query("alter table auth.users disable trigger on_auth_user_created");
    const u = (await db.query("insert into auth.users (email) values ('sinperfil@x.com') returning id")).rows[0].id;
    await db.query("alter table auth.users enable trigger on_auth_user_created");
    await db.query("begin");
    try {
      await db.query("set local role authenticated");
      await db.query("select set_config('request.jwt.claim.sub', $1, true)", [u]);
      const ws = (await db.query("select public.ensure_profile() as ws")).rows[0].ws;
      expect(ws).toBeTruthy();
      expect((await db.query("select display_name from profiles")).rows).toEqual([{ display_name: "sinperfil" }]);
      await expect(db.query("select public.ensure_profile_for($1)", [u])).rejects.toThrow(/permission denied/i);
    } finally {
      await db.query("rollback");
    }
  });

  it("onboarding: edad, origen y modo de ropa con sus límites; la persona los guarda en su perfil", async () => {
    const u = (await db.query("insert into auth.users (email) values ('onb@x.com') returning id")).rows[0].id;
    const ws = (await db.query("select id from workspaces where owner_id=$1", [u])).rows[0].id;
    // Por defecto, vacío (las cuentas antiguas no cambian).
    expect((await db.query("select age_range, heard_from, heard_from_other from profiles where user_id=$1", [u])).rows[0])
      .toEqual({ age_range: null, heard_from: null, heard_from_other: null });
    await expect(db.query("update profiles set age_range='12' where user_id=$1", [u])).rejects.toThrow(/age_range/);
    await expect(db.query("update profiles set heard_from='radio' where user_id=$1", [u])).rejects.toThrow(/heard_from/);
    await expect(db.query("update profiles set heard_from_other=repeat('x', 81) where user_id=$1", [u])).rejects.toThrow(/heard_from_other/);
    expect((await db.query("select quiet_days from profiles where user_id=$1", [u])).rows[0].quiet_days).toBeNull();
    await expect(db.query("update profiles set quiet_days='{7}' where user_id=$1", [u])).rejects.toThrow(/quiet_days/);
    await expect(db.query("update profiles set quiet_days='{-1,2}' where user_id=$1", [u])).rejects.toThrow(/quiet_days/);
    await expect(db.query("insert into businesses (workspace_id,user_id,name,apparel_mode) values ($1,$2,'R','both')", [ws, u])).rejects.toThrow(/apparel_mode/);
    await expect(db.query("insert into businesses (workspace_id,user_id,name,kind) values ($1,$2,'R','lemonade')", [ws, u])).rejects.toThrow(/kind/);
    for (const kind of ["resale", "digital", "custom_made", "photo_video", "ugc"]) {
      await db.query("insert into businesses (workspace_id,user_id,name,kind) values ($1,$2,$3,$3)", [ws, u, kind]);
    }
    await db.query("insert into businesses (workspace_id,user_id,name,kind,apparel_mode) values ($1,$2,'Ropa','custom_apparel','stock')", [ws, u]);

    await db.query("begin");
    try {
      await db.query("set local role authenticated");
      await db.query("select set_config('request.jwt.claim.sub', $1, true)", [u]);
      await db.query("update profiles set age_range='18_24', heard_from='other', heard_from_other='Un pódcast' where user_id=$1", [u]);
      expect((await db.query("select age_range, heard_from, heard_from_other from profiles")).rows).toEqual([{ age_range: "18_24", heard_from: "other", heard_from_other: "Un pódcast" }]);
      await db.query("update profiles set age_range='undisclosed', heard_from=null, heard_from_other=null where user_id=$1", [u]);
      // Días sin avisos (0 = domingo): la persona los cambia en su perfil.
      await db.query("update profiles set quiet_days='{0,6}' where user_id=$1", [u]);
      expect((await db.query("select quiet_days from profiles")).rows).toEqual([{ quiet_days: [0, 6] }]);
    } finally {
      await db.query("rollback");
    }
  });
});

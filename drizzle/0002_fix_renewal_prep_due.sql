-- 既存の未完了「更新提案の準備」（自動作成分）の期日を、更新案件の受注予定日の2か月前に揃える。
-- 2か月前がすでに過ぎている場合は今日（日本時間）にする。
UPDATE "next_actions" AS na
SET "due_date" = GREATEST((o."expected_close_date" - INTERVAL '2 months')::date, (now() AT TIME ZONE 'Asia/Tokyo')::date),
    "updated_at" = now()
FROM "opportunities" AS o
WHERE na."opportunity_id" = o."id"
  AND na."source" = '更新案件の自動作成'
  AND na."done" = false;

type Pool = { execute(sql: string, values: unknown[]): Promise<[unknown, unknown]> };
type Row = { title: string; mode: string; n: number; min: number; max: number };

/** The official archive localizes mission names. Keep the mode and complete title together. */
export function createAirMapRatings(pool: Pool) {
  const windowDays = 60;
  let cached: { time: number; json: string } | undefined;
  let pending: Promise<void> | undefined;
  async function refresh() {
    const [rows] = await pool.execute(
      `SELECT TRIM(item->>'$.mission') AS title, item->>'$.mode' AS mode,
              COUNT(DISTINCT replay_id) AS n,
              MIN(CAST(performance->>'$.roomBattleRating' AS DECIMAL(4,1))) AS min,
              MAX(CAST(performance->>'$.roomBattleRating' AS DECIMAL(4,1))) AS max
         FROM replay_battles WHERE start_time >= ? AND item->>'$.vehicleType' = 'aircraft'
          AND JSON_TYPE(performance->'$.roomBattleRating') IN ('INTEGER','DOUBLE','DECIMAL')
          AND COALESCE(performance->>'$.roomBattleRatingEstimated','false') <> 'true'
          AND CAST(performance->>'$.roomBattleRating' AS DECIMAL(4,1)) BETWEEN 1 AND 20
        GROUP BY title, mode`,
      [Math.ceil(Date.now()/1000 - windowDays*86400)],
    );
    const missions = (rows as Row[]).map(r => ({title:r.title,mode:r.mode,n:Number(r.n),min:Number(r.min),max:Number(r.max)}));
    cached = {time:Date.now(),json:JSON.stringify({windowDays,missions})};
  }
  return async () => {
    if (!cached || Date.now()-cached.time >= 3600000) {
      pending ??= refresh().finally(()=>{pending=undefined;});
      try { await pending; } catch { if (!cached) return Response.json({error:'空战权重加载失败'},{status:503}); }
    }
    return new Response(cached!.json,{headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=600'}});
  };
}

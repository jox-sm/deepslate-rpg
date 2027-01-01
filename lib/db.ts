import { sql } from '@/db/client';
import { GameCardProps } from '@/types/cards';
import { retry } from './retry';
import { classifyError } from '@/utilities/errorHandler';


export async function insertGame(game: GameCardProps) {
  try {
    const result = await retry(async () => {
      const rows = await sql`
        INSERT INTO games (id, name, description, image, tiny_image, tags, created_at, updated_at)
        VALUES (${game.id}, ${game.name}, ${game.description}, ${game.image}, ${game.tiny_image ?? null}, ${game.tags}, ${game.created_at}, ${game.updated_at})
        RETURNING id;
      `;
      return rows;
    }, 2, 500);
    return result[0];
  } catch (error) {
    const classified = classifyError(error, "db.insertGame");
    console.error("Error in insertGame:", classified.message);
    throw error;
  }
}

export async function insertGamesBatch(games: GameCardProps[]) {
  try{
  const tagsArray = games.map(g => `{${g.tags.join(',')}}`);

const result = await retry(async () => {
  const rows = await sql`
    INSERT INTO games (id, name, description, image, tiny_image, tags, created_at, updated_at)
    SELECT
      id::uuid, name, description, image, tiny_image,
      tags::text[],
      created_at::timestamptz, updated_at::timestamptz
    FROM UNNEST(
      ${games.map(g => g.id)}::uuid[],
      ${games.map(g => g.name)}::text[],
      ${games.map(g => g.description)}::text[],
      ${games.map(g => g.image)}::text[],
      ${games.map(g => g.tiny_image ?? null)}::text[],
      ${tagsArray}::text[],
      ${games.map(g => g.created_at)}::timestamptz[],
      ${games.map(g => g.updated_at)}::timestamptz[]
    ) AS t(id, name, description, image, tiny_image, tags, created_at, updated_at)
    RETURNING id;
  `;
  return rows;
}, 2, 500);
  return result;
  } catch (error: unknown) {
    const classified = classifyError(error, "db.insertGamesBatch");
    console.error("insertGamesBatch failed:", classified.message);
    console.error("Data sent:", JSON.stringify(games, null, 2));
    throw error;
  }
}


export async function updateGameLikes(id: string) {
  try {
    const now = new Date().toISOString();
    const result = await retry(async () => {
      const rows = await sql`
        UPDATE games
        SET likes_count = likes_count + 1, updated_at = ${now}
        WHERE id = ${id}
        RETURNING id;
      `;
      return rows;
    }, 2, 500);
    return result[0];
  } catch (error) {
    const classified = classifyError(error, "db.updateGameLikes");
    console.error("Error in updateGameLikes:", classified.message);
    throw error;
  }
}

export async function updateGamesLikesBatch(likesMap: Map<string, number>) {
  try {
    const ids = Array.from(likesMap.keys());
    const likesCounts = Array.from(likesMap.values());

    const result = await retry(async () => {
      const rows = await sql`
        UPDATE games
        SET
          likes_count = games.likes_count + updates.likes_delta,
          updated_at = NOW()
        FROM UNNEST(
          ${ids}::uuid[],
          ${likesCounts}::int[]
        ) AS updates(id, likes_delta)
        WHERE games.id = updates.id
        RETURNING games.id, games.likes_count;
      `;
      return rows;
    }, 2, 500);

    return result;
  } catch (error) {
    const classified = classifyError(error, "db.updateGamesLikesBatch");
    console.error("Error in updateGamesLikesBatch:", classified.message);
    throw error;
  }
}


export async function getGames(minimumLikes: number, idx: number) {
  try {
    const games = await retry(async () => {
      const rows = await sql`
        SELECT * FROM games
        WHERE likes_count >= ${minimumLikes}
        ORDER BY likes_count DESC
        LIMIT 6 OFFSET ${idx};
      `;
      return rows as GameCardProps[];
    }, 3, 500);

    return {
      games,
      nextIdx: idx + 6
    };
  } catch (error) {
    const classified = classifyError(error, "db.getGames");
    console.error("Error in getGames:", classified.message);
    throw error;
  }
}

export async function getGamesPaginated(limit: number, offset: number) {
  try {
    const games = await retry(async () => {
      const rows = await sql`
        SELECT * FROM games
        ORDER BY created_at DESC
        LIMIT ${limit} OFFSET ${offset};
      `;
      return rows as GameCardProps[];
    }, 3, 500);

    const countResult = await retry(async () => {
      const rows = await sql`SELECT COUNT(*) as total FROM games`;
      return rows;
    }, 3, 500);
    const total = Number(countResult[0]?.total || 0);

    return { games, total };
  } catch (error) {
    const classified = classifyError(error, "db.getGamesPaginated");
    console.error("Error in getGamesPaginated:", classified.message);
    throw error;
  }
}

export async function getGameById(id: string) {
  try {
    const games = await retry(async () => {
      const rows = await sql`
        SELECT * FROM games
        WHERE id = ${id}
        LIMIT 1;
      `;
      return rows as GameCardProps[];
    }, 3, 500);

    return games[0] || null;
  } catch (error) {
    const classified = classifyError(error, "db.getGameById");
    console.error("Error in getGameById:", classified.message);
    throw error;
  }
}

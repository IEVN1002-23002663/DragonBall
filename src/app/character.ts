export interface Character {
  id: number;
  name: string;
  ki: string;
  maxKi: string;
  race: string;
  gender: string;
  description: string;
  image: string;
  affiliation: string;
}

export interface CharacterResponse {
  items: Character[];
  meta: { currentPage: number; totalPages: number; totalItems: number; itemsPerPage: number };
}

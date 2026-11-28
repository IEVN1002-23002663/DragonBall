import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { EMPTY, Observable, expand, map, reduce } from 'rxjs';
import { Character, CharacterResponse } from './character';

@Injectable({ providedIn: 'root' })
export class DragonballService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = 'https://dragonball-api.com/api/characters';

  private getPage(page: number): Observable<CharacterResponse> {
    return this.http.get<CharacterResponse>(this.endpoint, {
      params: { page, limit: 10 }
    });
  }

  getCharacters(): Observable<Character[]> {
    return this.getPage(1).pipe(
      expand(response => response.meta.currentPage < response.meta.totalPages
        ? this.getPage(response.meta.currentPage + 1) : EMPTY, 1),
      map(response => response.items),
      reduce((all, items) => [...all, ...items], [] as Character[])
    );
  }
}

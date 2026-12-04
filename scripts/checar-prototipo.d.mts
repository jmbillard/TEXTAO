// Os tipos da checagem do protótipo (#446), para os testes em TypeScript.
export declare const RAIZ: string;
export declare function classesDoApp(raiz?: string): Set<string>;
export declare function checarPrototipo(dir: string, opcoes?: { raiz?: string; classes?: Set<string> }): string[];
export declare function pastaDoPrototipo(nome: string, raiz?: string): string;

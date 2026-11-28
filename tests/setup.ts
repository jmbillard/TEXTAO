// @ts-expect-error módulo JS sem tipos
import { QUEM_CHEGA } from '../servidor/papeis.mjs';

/* Os testes de antes dos papéis (#203) conferem o que cada pessoa logada fazia: quem chega, nos testes, é Designer (a
   base de quem trabalhava: ver, revisar, enviar, comentar, cadastrar). Na partida de verdade, quem chega é Convidado;
   o teste da migração (tests/papeis-migracao-servidor.test.ts) volta a ele. */
QUEM_CHEGA.papel = 'designer';

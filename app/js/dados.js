// Catálogo: equipamentos, grupos musculares e exercícios.
// Para incluir um exercício: acrescente uma linha em EXERCICIOS e o movimento em movimentos.js.
{
const EQUIPAMENTOS = [
  { id: 'halteres', nome: 'Halteres', dica: 'Pesos livres de mão', tipico: true },
  { id: 'banco', nome: 'Banco', dica: 'Reto ou ajustável', tipico: true },
  { id: 'polia', nome: 'Polia ou crossover', dica: 'Torre com cabo e puxador', tipico: true },
  { id: 'colchonete', nome: 'Colchonete', dica: 'Conforto nos exercícios de solo', tipico: true, apoio: true },
  { id: 'esteira', nome: 'Esteira', dica: 'Caminhada e corrida', tipico: true },
  { id: 'bike', nome: 'Bicicleta ergométrica', dica: 'Vertical ou horizontal', tipico: false },
  { id: 'supinomaq', nome: 'Supino máquina', dica: 'Empurrar sentado', tipico: false },
  { id: 'extensora', nome: 'Cadeira extensora', dica: 'Esticar os joelhos sentado', tipico: false },
  { id: 'leg', nome: 'Leg press', dica: 'Empurrar a plataforma', tipico: false },
  { id: 'barra', nome: 'Barra e anilhas', dica: 'Barra reta ou W', tipico: false },
  { id: 'barrafixa', nome: 'Barra fixa', dica: 'Para se pendurar', tipico: false },
  { id: 'kettlebell', nome: 'Kettlebell', dica: 'Peso com alça', tipico: false },
  { id: 'elastico', nome: 'Elástico', dica: 'Faixa ou tubo', tipico: false },
  { id: 'caneleira', nome: 'Caneleira', dica: 'Peso de tornozelo', tipico: false },
];

const GRUPOS = {
  peito: 'Peito', costas: 'Costas', ombros: 'Ombros', biceps: 'Bíceps', triceps: 'Tríceps',
  quadriceps: 'Quadríceps', posterior: 'Posterior de coxa', gluteos: 'Glúteos',
  panturrilha: 'Panturrilha', abdomen: 'Abdômen', cardio: 'Cardio',
};

const OBJETIVOS = {
  hipertrofia: { nome: 'Ganhar massa', reps: [8, 12], series: 3, descanso: 75, cardio: 0 },
  forca: { nome: 'Ganhar força', reps: [5, 8], series: 4, descanso: 120, cardio: 0 },
  emagrecimento: { nome: 'Emagrecer', reps: [12, 15], series: 3, descanso: 45, cardio: 10 },
  condicionamento: { nome: 'Condicionamento', reps: [15, 20], series: 3, descanso: 30, cardio: 8 },
};
const NIVEIS = { 1: 'Iniciante', 2: 'Intermediário', 3: 'Avançado' };
const REGIOES = { joelho: 'Joelho', lombar: 'Lombar', ombro: 'Ombro', punho: 'Punho' };

// id | nome | grupo | equipamentos | nível | regiões que exige | músculos em destaque | passos | erro comum | tipo
// tipo: c = carga, p = peso do corpo, t = tempo (segundos)
const linhas = [
['flexao','Flexão de braço','peito','',2,'punho,ombro','peito,triceps,ombros',['Mãos um pouco além da largura dos ombros.','Corpo reto da cabeça aos pés, abdômen firme.','Desça até o peito quase tocar o chão e empurre.'],'Deixar o quadril cair.','p'],
['flexaojoelho','Flexão com joelhos apoiados','peito','',1,'punho','peito,triceps',['Apoie os joelhos e alinhe quadril e ombros.','Desça o peito com os cotovelos levemente abertos.','Empurre o chão até esticar os braços.'],'Empinar o quadril.','p'],
['supinohalter','Supino com halteres','peito','halteres,banco',1,'ombro','peito,triceps',['Deitado no banco, pés firmes no chão.','Desça os halteres até a linha do peito.','Empurre para cima sem bater os pesos.'],'Abrir demais os cotovelos na descida.','c'],
['crucifixo','Crucifixo com halteres','peito','halteres,banco',2,'ombro','peito',['Braços acima do peito, cotovelos levemente dobrados.','Abra os braços até sentir o peito alongar.','Feche como em um abraço.'],'Usar carga alta e descer além do ombro.','c'],
['supinomaquina','Supino na máquina','peito','supinomaq',1,'','peito,triceps',['Ajuste o banco para a pegada ficar no meio do peito.','Costas apoiadas no encosto.','Empurre e volte devagar.'],'Tirar as costas do encosto.','c'],
['crossover','Crucifixo na polia','peito','polia',2,'','peito',['Um passo à frente da torre, tronco levemente inclinado.','Braços abertos, cotovelos semiflexionados.','Junte as mãos à frente do peito e volte devagar.'],'Dobrar os cotovelos e virar um empurrão.','c'],

['puxada','Puxada alta na polia','costas','polia',1,'','costas,biceps',['Sentado, segure a barra mais aberta que os ombros.','Puxe até a parte alta do peito.','Suba controlando, sem soltar os ombros.'],'Balançar o tronco para puxar.','c'],
['remadabaixa','Remada baixa na polia','costas','polia',1,'','costas,biceps',['Sentado, joelhos levemente dobrados, coluna reta.','Puxe o pegador até o abdômen.','Aproxime as escápulas e volte devagar.'],'Jogar o tronco para trás.','c'],
['remadaunilateral','Remada unilateral com halter','costas','halteres,banco',1,'','costas,biceps',['Um joelho e uma mão apoiados no banco.','Costas retas, paralelas ao chão.','Puxe o halter em direção ao quadril.'],'Girar o tronco para subir o peso.','c'],
['remadacurvada','Remada curvada com halteres','costas','halteres',2,'lombar','costas,biceps',['Incline o tronco, joelhos levemente dobrados.','Coluna neutra e abdômen firme.','Puxe os cotovelos para trás, rentes ao corpo.'],'Arredondar as costas.','c'],
['remadabarra','Remada curvada com barra','costas','barra',2,'lombar','costas,biceps',['Incline o tronco com a coluna reta.','Puxe a barra até o abdômen.','Desça sem perder a inclinação.'],'Subir o tronco a cada repetição.','c'],
['barrafixa','Barra fixa','costas','barrafixa',3,'ombro','costas,biceps',['Segure a barra um pouco além dos ombros.','Puxe até o queixo passar da barra.','Desça até esticar os braços.'],'Usar impulso das pernas.','p'],
['remadaelastico','Remada com elástico','costas','elastico',1,'','costas,biceps',['Prenda o elástico em um ponto firme, na altura do abdômen.','Puxe os cotovelos para trás.','Volte segurando a tensão.'],'Deixar os ombros subirem.','c'],
['superman','Super-homem no solo','costas','',1,'lombar','costas,gluteos',['Deitado de barriga para baixo, braços à frente.','Eleve braços, peito e pernas ao mesmo tempo.','Segure 1 segundo e desça.'],'Forçar o pescoço para cima.','p'],

['desenvolvimento','Desenvolvimento com halteres','ombros','halteres',1,'ombro','ombros,triceps',['Halteres na altura das orelhas.','Empurre para cima sem arquear a lombar.','Desça até a linha dos ombros.'],'Inclinar o tronco para trás.','c'],
['elevacaolateral','Elevação lateral','ombros','halteres',1,'','ombros',['Halteres ao lado do corpo.','Suba os braços até a altura dos ombros.','Desça em 2 ou 3 segundos.'],'Encolher os ombros e balançar.','c'],
['lateralelastico','Elevação lateral com elástico','ombros','elastico',1,'','ombros',['Pise no meio do elástico.','Abra os braços até a altura dos ombros.','Desça segurando a tensão.'],'Subir acima dos ombros.','c'],
['facepull','Puxada para o rosto na polia','ombros','polia',2,'','ombros,costas',['Polia na altura do rosto.','Puxe em direção à testa, abrindo os cotovelos.','Aproxime as escápulas e volte.'],'Puxar com carga alta e perder a postura.','c'],
['flexaopike','Flexão com quadril elevado','ombros','',2,'ombro,punho','ombros,triceps',['Forme um V invertido com o corpo.','Desça a cabeça em direção ao chão, entre as mãos.','Empurre até esticar os braços.'],'Baixar o quadril e virar flexão comum.','p'],

['roscahalter','Rosca direta com halteres','biceps','halteres',1,'','biceps',['Cotovelos colados ao tronco.','Suba os halteres girando a palma para cima.','Desça até quase esticar os braços.'],'Levar os cotovelos para a frente.','c'],
['roscabarra','Rosca direta com barra','biceps','barra',1,'punho','biceps',['Pegada na largura dos ombros.','Suba a barra sem mover os cotovelos.','Desça devagar.'],'Balançar o quadril.','c'],
['roscapolia','Rosca na polia baixa','biceps','polia',1,'','biceps',['De frente para a polia baixa, cotovelos fixos.','Puxe a barra até perto dos ombros.','Volte mantendo a tensão.'],'Afastar os cotovelos do corpo.','c'],
['roscaelastico','Rosca com elástico','biceps','elastico',1,'','biceps',['Pise no elástico e segure as pontas.','Dobre os cotovelos até o fim.','Desça em 2 segundos.'],'Soltar o elástico na descida.','c'],

['tricepspolia','Tríceps na polia','triceps','polia',1,'','triceps',['Cotovelos colados ao tronco.','Empurre a barra até esticar os braços.','Volte até 90 graus.'],'Usar o peso do corpo para empurrar.','c'],
['tricepsfrances','Tríceps francês com halter','triceps','halteres',2,'ombro','triceps',['Segure um halter com as duas mãos acima da cabeça.','Desça atrás da cabeça, dobrando só os cotovelos.','Estique os braços.'],'Abrir os cotovelos.','c'],
['mergulho','Mergulho no banco','triceps','banco',2,'ombro,punho','triceps,peito',['Mãos na borda do banco, pernas à frente.','Desça o quadril rente ao banco.','Pare quando os cotovelos chegarem a 90 graus e suba.'],'Descer demais e forçar o ombro.','p'],
['flexaofechada','Flexão com mãos fechadas','triceps','',2,'punho','triceps,peito',['Mãos próximas, embaixo do peito.','Desça com os cotovelos rentes ao corpo.','Empurre mantendo o corpo reto.'],'Abrir os cotovelos para os lados.','p'],

['agachamento','Agachamento livre','quadriceps','',1,'joelho','quadriceps,gluteos',['Pés na largura dos ombros.','Leve o quadril para trás e desça.','Suba empurrando o chão com o pé inteiro.'],'Deixar os joelhos caírem para dentro.','p'],
['goblet','Agachamento com halter no peito','quadriceps','halteres',1,'joelho','quadriceps,gluteos',['Segure um halter junto ao peito.','Desça com o tronco firme.','Suba sem tirar os calcanhares do chão.'],'Afastar o peso do corpo.','c'],
['gobletkettle','Agachamento com kettlebell','quadriceps','kettlebell',1,'joelho','quadriceps,gluteos',['Segure o kettlebell junto ao peito.','Desça até as coxas ficarem paralelas ao chão.','Suba firme.'],'Curvar as costas.','c'],
['agachamentobarra','Agachamento com barra','quadriceps','barra',3,'joelho,lombar','quadriceps,gluteos',['Barra apoiada no trapézio, nunca no pescoço.','Desça com a coluna neutra.','Suba com quadril e ombros juntos.'],'Treinar pesado sem apoio de segurança.','c'],
['afundo','Afundo','quadriceps','',1,'joelho','quadriceps,gluteos',['Dê um passo à frente e mantenha os pés fixos.','Desça até o joelho de trás quase tocar o chão.','Suba e repita; depois troque a perna.'],'Fazer um passo curto demais.','p'],
['afundohalter','Afundo com halteres','quadriceps','halteres',2,'joelho','quadriceps,gluteos',['Halteres ao lado do corpo.','Desça na vertical, com o tronco ereto.','Empurre com o pé da frente. Troque a perna.'],'Inclinar o tronco à frente.','c'],
['extensora','Cadeira extensora','quadriceps','extensora',1,'joelho','quadriceps',['Joelhos alinhados com o eixo da máquina.','Estique as pernas até o fim.','Desça em 2 ou 3 segundos.'],'Deixar o peso despencar.','c'],
['legpress','Leg press','quadriceps','leg',1,'','quadriceps,gluteos',['Pés na largura do quadril, no meio da plataforma.','Desça até cerca de 90 graus nos joelhos.','Empurre sem travar os joelhos.'],'Descolar o quadril do banco.','c'],
['paredinha','Agachamento parado na parede','quadriceps','',1,'','quadriceps,gluteos',['Encoste as costas na parede.','Desça até as coxas ficarem paralelas ao chão.','Segure respirando normalmente.'],'Apoiar as mãos nas coxas.','t'],
['subidabanco','Subida no banco','quadriceps','banco',2,'joelho','quadriceps,gluteos',['Use um banco firme e apoie o pé inteiro.','Suba empurrando com a perna de cima.','Desça devagar. Troque a perna.'],'Pegar impulso com o pé de baixo.','p'],

['stiff','Stiff com halteres','posterior','halteres',2,'lombar','posterior,gluteos',['Joelhos levemente dobrados.','Leve o quadril para trás, halteres perto das pernas.','Suba contraindo os glúteos.'],'Arredondar as costas.','c'],
['stiffbarra','Stiff com barra','posterior','barra',2,'lombar','posterior,gluteos',['Barra rente às coxas.','Desça até sentir alongar atrás da coxa.','Suba com o quadril.'],'Afastar a barra do corpo.','c'],
['flexorape','Flexão de joelho em pé','posterior','caneleira',1,'','posterior',['Apoie-se em uma parede, caneleira no tornozelo.','Leve o calcanhar em direção ao glúteo.','Desça devagar. Troque a perna.'],'Levar a coxa para a frente.','c'],
['ponteunilateral','Elevação pélvica com uma perna','posterior','',2,'','posterior,gluteos',['Deitado, um pé no chão e a outra perna esticada.','Suba o quadril empurrando com o calcanhar.','Desça sem encostar. Troque a perna.'],'Girar o quadril.','p'],

['ponte','Elevação pélvica','gluteos','',1,'','gluteos,posterior',['Deitado, pés no chão perto do quadril.','Suba o quadril até alinhar com os joelhos.','Aperte os glúteos por 1 segundo e desça.'],'Arquear a lombar no alto.','p'],
['coice','Quatro apoios para glúteo','gluteos','',1,'punho','gluteos',['Apoie mãos e joelhos no chão.','Empurre o calcanhar para o teto, joelho a 90 graus.','Desça sem encostar. Troque a perna.'],'Girar o quadril para o lado.','p'],
['coicecaneleira','Quatro apoios com caneleira','gluteos','caneleira',1,'punho','gluteos',['Caneleira no tornozelo da perna que trabalha.','Empurre o calcanhar para o teto.','Desça devagar. Troque a perna.'],'Arquear as costas para subir mais.','c'],
['swing','Balanço com kettlebell','gluteos','kettlebell',3,'lombar','gluteos,posterior',['Leve o quadril para trás, coluna reta.','Estenda o quadril com força para lançar o peso.','Deixe voltar entre as pernas.'],'Levantar com os braços.','c'],

['panturrilha','Panturrilha em pé','panturrilha','',1,'','panturrilha',['Pés na largura do quadril.','Suba na ponta dos pés.','Segure 1 segundo e desça devagar.'],'Fazer rápido, com impulso.','p'],
['panturrilhahalter','Panturrilha com halteres','panturrilha','halteres',1,'','panturrilha',['Halteres ao lado do corpo.','Suba o máximo que conseguir.','Desça até sentir alongar.'],'Dobrar os joelhos.','c'],

['prancha','Prancha','abdomen','',1,'','abdomen',['Antebraços no chão, cotovelos sob os ombros.','Corpo reto, glúteos e abdômen firmes.','Segure respirando.'],'Deixar o quadril cair ou subir.','t'],
['abdominal','Abdominal curto','abdomen','',1,'','abdomen',['Deitado, joelhos dobrados.','Tire os ombros do chão, soltando o ar.','Desça sem relaxar.'],'Puxar a cabeça com as mãos.','p'],
['elevacaopernas','Elevação de pernas','abdomen','',2,'lombar','abdomen',['Deitado, braços ao lado do corpo.','Suba as pernas até a vertical.','Desça sem tirar a lombar do chão.'],'Arquear a lombar na descida.','p'],
['escalador','Escalador','abdomen','',2,'punho','abdomen,quadriceps',['Posição de flexão, braços esticados.','Traga um joelho por vez em direção ao peito.','Mantenha o quadril baixo.'],'Quicar o quadril.','t'],

['caminhada','Caminhada ou corrida na esteira','cardio','esteira',1,'','quadriceps,panturrilha',['Comece leve por 2 minutos.','Aumente até conseguir falar só frases curtas.','Reduza no último minuto.'],'Segurar nas barras o tempo todo.','t'],
['pedalada','Bicicleta ergométrica','cardio','bike',1,'','quadriceps,panturrilha',['Banco na altura do quadril.','Joelho quase esticado embaixo.','Mantenha ritmo constante.'],'Banco baixo demais.','t'],
['corridaparada','Corrida no lugar','cardio','',1,'joelho','quadriceps,panturrilha',['Eleve os joelhos alternadamente.','Caia na parte da frente do pé.','Use os braços para dar ritmo.'],'Bater o calcanhar no chão.','t'],
['polichinelo','Polichinelo','cardio','',1,'joelho,ombro','panturrilha,ombros',['Salte abrindo pernas e braços.','Volte à posição inicial em outro salto.','Joelhos sempre levemente dobrados.'],'Cair com as pernas rígidas.','t'],
];

const sep = s => s ? s.split(',') : [];
const EXERCICIOS = linhas.map(([id, nome, grupo, eq, nivel, exige, musculos, passos, erro, tipo]) =>
  ({ id, nome, grupo, equip: sep(eq), nivel, exige: sep(exige), musculos: sep(musculos), passos, erro, tipo }));

const api = { EQUIPAMENTOS, GRUPOS, OBJETIVOS, NIVEIS, REGIOES, EXERCICIOS,
  EX: Object.fromEntries(EXERCICIOS.map(e => [e.id, e])) };
if (typeof module !== 'undefined') module.exports = api; else window.Dados = api;
}

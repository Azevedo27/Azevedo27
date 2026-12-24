# Colocar o site com login no ar

Endereço final: `https://azevedo27.github.io/Azevedo27/`. Os nomes dos menus podem variar um pouco.

## 1. Supabase (banco e login)
1. Crie uma conta em supabase.com e ative a verificação em duas etapas dela: quem entra ali acessa todo o banco.
2. Crie um projeto na região **South America (São Paulo)**. Guarde a senha do banco em um gerenciador de senhas; o app não precisa dela.
3. Em **SQL Editor**, cole todo o arquivo `banco/esquema.sql` e clique em **Run**.
4. Em **Authentication > Sign In / Providers > Email**:
   - desligue **Confirm email** (o convite já identifica a pessoa);
   - em tamanho mínimo da senha, coloque **10**;
   - mantenha ligado **Allow new users to sign up**. O banco recusa qualquer cadastro sem convite.
5. Em **Authentication > URL Configuration**, coloque o endereço final em **Site URL** e em **Redirect URLs**.
6. Em **Project Settings > API Keys**, copie o endereço do projeto e a chave **publishable** para `web/config.json`. Essas duas informações são públicas por natureza. **Nunca** use nem envie a chave `secret` ou `service_role`.

## 2. GitHub (endereço do site)
Em **Settings > Pages > Source**, escolha **GitHub Actions**. Cada mudança no ramo `main` testa e atualiza o site.

## 3. Seu acesso de administrador
No **SQL Editor**, troque o e-mail e o nome e execute:
```sql
select 'https://azevedo27.github.io/Azevedo27/#convite=' || privado.criar_admin('seu-email@exemplo.com', 'Seu nome');
```
Abra o link, crie a senha e leia o código QR com um aplicativo autenticador.

## 4. Nova senha por e-mail (antes de convidar os moradores)
O e-mail padrão do Supabase só entrega à equipe do projeto. Para “Esqueci minha senha” funcionar para todos, configure um servidor de envio em **Authentication > SMTP**. Sem isso, quem esquecer a senha só volta com a remoção da conta e um novo convite, perdendo o histórico.

## Se algo der errado
- **Perdeu o celular do autenticador:** no SQL Editor, execute `delete from auth.mfa_factors where user_id = (select id from auth.users where email = 'seu-email@exemplo.com');` e entre de novo para cadastrar outro.
- **Morador que ativou as duas etapas perdeu o celular:** o mesmo comando acima, com o e-mail dele. Confirme antes, por telefone ou pessoalmente, que o pedido é dele.
- **Projeto pausado:** no plano gratuito, o Supabase pausa projetos sem uso por cerca de uma semana. Reative no painel.

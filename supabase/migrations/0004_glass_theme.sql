-- Wasla 0004: glass colour theme for cards.
alter table public.cards drop constraint if exists cards_theme_check;
alter table public.cards add constraint cards_theme_check check (theme in ('sage','sky','blush','sand','night','glass'));

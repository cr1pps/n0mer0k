create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('n0merok-season-rollover','* * * * *','select public.season_rollover();');
select cron.schedule('n0merok-auction-settlement','* * * * *','select public.auction_settle();');

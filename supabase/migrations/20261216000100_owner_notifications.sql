-- Owner notifications: a paid booking already notifies the owner (confirm_payment); add the missing case — a customer cancelling a paid booking.
-- Push delivery is unchanged: the send-push function reads every new row of public.notifications.
create or replace function public.notify_owner_cancel() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'cancelled' and old.status = 'completed' and new.owner_id is not null
     and new.cancelled_by is distinct from new.owner_id then
    insert into public.notifications (user_id, icon, title, msg)
    values (new.owner_id, 'fa-circle-xmark', 'Booking cancelled by customer', 'Booking ' || new.id || ' was cancelled.');
  end if;
  return new;
end $$;

drop trigger if exists bookings_notify_owner_cancel on public.bookings;
create trigger bookings_notify_owner_cancel after update of status on public.bookings
  for each row execute function public.notify_owner_cancel();

-- the notifications list is read newest-first per user
create index if not exists notifications_user_created_idx on public.notifications (user_id, created_at desc);

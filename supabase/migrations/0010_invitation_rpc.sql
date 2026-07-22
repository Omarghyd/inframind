-- InfraMind: secure invitation acceptance (security definer, validates token/email/expiry)

create or replace function accept_invitation(p_token text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invitation invitations%rowtype;
  v_user_email text;
begin
  select email into v_user_email from auth.users where id = auth.uid();
  if v_user_email is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_invitation from invitations
    where token = p_token and status = 'pending'
    for update;

  if v_invitation.id is null then
    raise exception 'Invitation not found or already used';
  end if;

  if v_invitation.expires_at < now() then
    update invitations set status = 'expired' where id = v_invitation.id;
    raise exception 'Invitation has expired';
  end if;

  if lower(v_invitation.email) <> lower(v_user_email) then
    raise exception 'Invitation email does not match your account email';
  end if;

  insert into organisation_members (organisation_id, user_id, role, business_area_id, status)
  values (v_invitation.organisation_id, auth.uid(), v_invitation.role, v_invitation.business_area_id, 'active')
  on conflict (organisation_id, user_id) do update set role = excluded.role, status = 'active';

  update invitations set status = 'accepted' where id = v_invitation.id;

  return v_invitation.organisation_id;
end;
$$;

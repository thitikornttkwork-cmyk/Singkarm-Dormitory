-- Run this once in Supabase SQL Editor.
-- Approves a pending booking and marks its room occupied atomically.

CREATE OR REPLACE FUNCTION public.admin_confirm_booking(p_booking_id bigint)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_room_id bigint;
    v_booking_status text;
    v_room_status text;
BEGIN
    IF auth.uid() IS NULL OR NOT public.is_dorm_admin() THEN
        RAISE EXCEPTION 'Not authorized to manage bookings';
    END IF;

    SELECT room_id, status
      INTO v_room_id, v_booking_status
      FROM public.bookings
     WHERE id = p_booking_id
     FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Booking not found';
    END IF;

    IF v_booking_status <> 'pending' THEN
        RAISE EXCEPTION 'Booking is no longer pending';
    END IF;

    IF v_room_id IS NULL THEN
        RAISE EXCEPTION 'This booking has no assigned room';
    END IF;

    SELECT status
      INTO v_room_status
      FROM public.rooms
     WHERE id = v_room_id
     FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Room not found';
    END IF;

    IF v_room_status <> 'available' THEN
        RAISE EXCEPTION 'Room is not available';
    END IF;

    UPDATE public.rooms
       SET status = 'occupied'
     WHERE id = v_room_id;

    UPDATE public.bookings
       SET status = 'confirmed'
     WHERE id = p_booking_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_confirm_booking(bigint) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_confirm_booking(bigint) FROM anon;
GRANT EXECUTE ON FUNCTION public.admin_confirm_booking(bigint) TO authenticated;

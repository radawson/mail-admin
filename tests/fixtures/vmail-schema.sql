--
-- PostgreSQL database dump
--


-- Dumped from database version 16.16 (Ubuntu 16.16-0ubuntu0.24.04.1)
-- Dumped by pg_dump version 16.16 (Ubuntu 16.16-0ubuntu0.24.04.1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: merge_quota(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.merge_quota() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NEW.messages < 0 OR NEW.messages IS NULL THEN
        -- ugly kludge: we came here from this function, really do try to insert
        IF NEW.messages IS NULL THEN
            NEW.messages = 0;
        ELSE
            NEW.messages = -NEW.messages;
        END IF;
        return NEW;
    END IF;

    LOOP
        UPDATE used_quota
        SET bytes = bytes + NEW.bytes, messages = messages + NEW.messages, domain=split_part(NEW.username, '@', 2)
        WHERE username = NEW.username;
        IF found THEN
            RETURN NULL;
        END IF;

        BEGIN
            IF NEW.messages = 0 THEN
                INSERT INTO used_quota (bytes, messages, username, domain)
                VALUES (NEW.bytes, NULL, NEW.username, split_part(NEW.username, '@', 2));
            ELSE
                INSERT INTO used_quota (bytes, messages, username, domain)
                VALUES (NEW.bytes, -NEW.messages, NEW.username, split_part(NEW.username, '@', 2));
            END IF;
            return NULL;
            EXCEPTION WHEN unique_violation THEN
            -- someone just inserted the record, update it
        END;
    END LOOP;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: admin; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin (
    username character varying(255) DEFAULT ''::character varying NOT NULL,
    password character varying(255) DEFAULT ''::character varying NOT NULL,
    name character varying(255) DEFAULT ''::character varying NOT NULL,
    language character varying(5) DEFAULT ''::character varying NOT NULL,
    passwordlastchange timestamp without time zone DEFAULT (now())::timestamp without time zone NOT NULL,
    settings text DEFAULT ''::text NOT NULL,
    created timestamp without time zone DEFAULT (now())::timestamp without time zone NOT NULL,
    modified timestamp without time zone DEFAULT (now())::timestamp without time zone NOT NULL,
    expired timestamp without time zone DEFAULT '9999-12-31 01:01:01'::timestamp without time zone NOT NULL,
    active smallint DEFAULT 1 NOT NULL
);


--
-- Name: alias; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.alias (
    address character varying(255) DEFAULT ''::character varying NOT NULL,
    name character varying(255) DEFAULT ''::character varying NOT NULL,
    accesspolicy character varying(30) DEFAULT ''::character varying NOT NULL,
    domain character varying(255) DEFAULT ''::character varying NOT NULL,
    created timestamp without time zone DEFAULT (now())::timestamp without time zone NOT NULL,
    modified timestamp without time zone DEFAULT (now())::timestamp without time zone NOT NULL,
    expired timestamp without time zone DEFAULT '9999-12-31 01:01:01'::timestamp without time zone NOT NULL,
    active smallint DEFAULT 1 NOT NULL
);


--
-- Name: alias_domain; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.alias_domain (
    alias_domain character varying(255) NOT NULL,
    target_domain character varying(255) NOT NULL,
    created timestamp without time zone DEFAULT (now())::timestamp without time zone NOT NULL,
    modified timestamp without time zone DEFAULT (now())::timestamp without time zone NOT NULL,
    active smallint DEFAULT 1 NOT NULL
);


--
-- Name: anyone_shares; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.anyone_shares (
    from_user character varying(255) NOT NULL,
    dummy character(1)
);


--
-- Name: deleted_mailboxes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.deleted_mailboxes (
    id integer NOT NULL,
    "timestamp" timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    username character varying(255) DEFAULT ''::character varying NOT NULL,
    domain character varying(255) DEFAULT ''::character varying NOT NULL,
    maildir character varying(255) DEFAULT ''::character varying NOT NULL,
    bytes bigint DEFAULT 0 NOT NULL,
    messages bigint DEFAULT 0 NOT NULL,
    admin character varying(255) DEFAULT ''::character varying NOT NULL,
    delete_date date
);


--
-- Name: deleted_mailboxes_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.deleted_mailboxes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: deleted_mailboxes_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.deleted_mailboxes_id_seq OWNED BY public.deleted_mailboxes.id;


--
-- Name: domain; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.domain (
    domain character varying(255) DEFAULT ''::character varying NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    disclaimer text DEFAULT ''::text NOT NULL,
    aliases bigint DEFAULT 0 NOT NULL,
    mailboxes bigint DEFAULT 0 NOT NULL,
    maillists bigint DEFAULT 0 NOT NULL,
    maxquota bigint DEFAULT 0 NOT NULL,
    quota bigint DEFAULT 0 NOT NULL,
    transport character varying(255) DEFAULT 'dovecot'::character varying NOT NULL,
    settings text DEFAULT ''::text NOT NULL,
    backupmx smallint DEFAULT 0 NOT NULL,
    created timestamp without time zone DEFAULT (now())::timestamp without time zone NOT NULL,
    modified timestamp without time zone DEFAULT (now())::timestamp without time zone NOT NULL,
    expired timestamp without time zone DEFAULT '9999-12-31 01:01:01'::timestamp without time zone NOT NULL,
    active smallint DEFAULT 1 NOT NULL
);


--
-- Name: domain_admins; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.domain_admins (
    username character varying(255) DEFAULT ''::character varying NOT NULL,
    domain character varying(255) DEFAULT ''::character varying NOT NULL,
    created timestamp without time zone DEFAULT (now())::timestamp without time zone NOT NULL,
    modified timestamp without time zone DEFAULT (now())::timestamp without time zone NOT NULL,
    expired timestamp without time zone DEFAULT '9999-12-31 01:01:01'::timestamp without time zone NOT NULL,
    active smallint DEFAULT 1 NOT NULL
);


--
-- Name: forwardings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.forwardings (
    id integer NOT NULL,
    address character varying(255) DEFAULT ''::character varying NOT NULL,
    forwarding character varying(255) DEFAULT ''::character varying NOT NULL,
    domain character varying(255) DEFAULT ''::character varying NOT NULL,
    dest_domain character varying(255) DEFAULT ''::character varying NOT NULL,
    is_maillist smallint DEFAULT 0 NOT NULL,
    is_list smallint DEFAULT 0 NOT NULL,
    is_forwarding smallint DEFAULT 0 NOT NULL,
    is_alias smallint DEFAULT 0 NOT NULL,
    active smallint DEFAULT 1 NOT NULL
);


--
-- Name: forwardings_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.forwardings_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: forwardings_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.forwardings_id_seq OWNED BY public.forwardings.id;


--
-- Name: last_login; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.last_login (
    username character varying(255) DEFAULT ''::character varying NOT NULL,
    domain character varying(255) DEFAULT ''::character varying NOT NULL,
    imap bigint,
    pop3 bigint,
    lda bigint
);


--
-- Name: mailbox; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mailbox (
    username character varying(255) NOT NULL,
    password character varying(255) DEFAULT ''::character varying NOT NULL,
    name character varying(255) DEFAULT ''::character varying NOT NULL,
    language character varying(5) DEFAULT ''::character varying NOT NULL,
    first_name character varying(255) DEFAULT ''::character varying NOT NULL,
    last_name character varying(255) DEFAULT ''::character varying NOT NULL,
    mobile character varying(255) DEFAULT ''::character varying NOT NULL,
    telephone character varying(255) DEFAULT ''::character varying NOT NULL,
    recovery_email character varying(255) DEFAULT ''::character varying NOT NULL,
    birthday date DEFAULT '0001-01-01'::date NOT NULL,
    mailboxformat character varying(50) DEFAULT 'maildir'::character varying NOT NULL,
    mailboxfolder character varying(50) DEFAULT 'Maildir'::character varying NOT NULL,
    storagebasedirectory character varying(255) DEFAULT '/var/vmail'::character varying NOT NULL,
    storagenode character varying(255) DEFAULT 'vmail1'::character varying NOT NULL,
    maildir character varying(255) DEFAULT ''::character varying NOT NULL,
    quota bigint DEFAULT 0 NOT NULL,
    domain character varying(255) DEFAULT ''::character varying NOT NULL,
    transport character varying(255) DEFAULT ''::character varying NOT NULL,
    department character varying(255) DEFAULT ''::character varying NOT NULL,
    rank character varying(255) DEFAULT 'normal'::character varying NOT NULL,
    employeeid character varying(255) DEFAULT ''::character varying NOT NULL,
    isadmin smallint DEFAULT 0 NOT NULL,
    isglobaladmin smallint DEFAULT 0 NOT NULL,
    enablesmtp smallint DEFAULT 1 NOT NULL,
    enablesmtpsecured smallint DEFAULT 1 NOT NULL,
    enablepop3 smallint DEFAULT 1 NOT NULL,
    enablepop3secured smallint DEFAULT 1 NOT NULL,
    enablepop3tls smallint DEFAULT 1 NOT NULL,
    enableimap smallint DEFAULT 1 NOT NULL,
    enableimapsecured smallint DEFAULT 1 NOT NULL,
    enableimaptls smallint DEFAULT 1 NOT NULL,
    enabledeliver smallint DEFAULT 1 NOT NULL,
    enablelda smallint DEFAULT 1 NOT NULL,
    enablemanagesieve smallint DEFAULT 1 NOT NULL,
    enablemanagesievesecured smallint DEFAULT 1 NOT NULL,
    enablesieve smallint DEFAULT 1 NOT NULL,
    enablesievesecured smallint DEFAULT 1 NOT NULL,
    enablesievetls smallint DEFAULT 1 NOT NULL,
    enableinternal smallint DEFAULT 1 NOT NULL,
    enabledoveadm smallint DEFAULT 1 NOT NULL,
    "enablelib-storage" smallint DEFAULT 1 NOT NULL,
    "enablequota-status" smallint DEFAULT 1 NOT NULL,
    "enableindexer-worker" smallint DEFAULT 1 NOT NULL,
    enablelmtp smallint DEFAULT 1 NOT NULL,
    enabledsync smallint DEFAULT 1 NOT NULL,
    enablesogo smallint DEFAULT 1 NOT NULL,
    enablesogowebmail character varying(1) DEFAULT 'y'::character varying NOT NULL,
    enablesogocalendar character varying(1) DEFAULT 'y'::character varying NOT NULL,
    enablesogoactivesync character varying(1) DEFAULT 'y'::character varying NOT NULL,
    allow_nets text,
    disclaimer text DEFAULT ''::text NOT NULL,
    settings text DEFAULT ''::text NOT NULL,
    passwordlastchange timestamp without time zone DEFAULT (now())::timestamp without time zone NOT NULL,
    created timestamp without time zone DEFAULT (now())::timestamp without time zone NOT NULL,
    modified timestamp without time zone DEFAULT (now())::timestamp without time zone NOT NULL,
    expired timestamp without time zone DEFAULT '9999-12-31 01:01:01'::timestamp without time zone NOT NULL,
    active smallint DEFAULT 1 NOT NULL
);


--
-- Name: maillist_owners; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.maillist_owners (
    id integer NOT NULL,
    address character varying(255) DEFAULT ''::character varying NOT NULL,
    owner character varying(255) DEFAULT ''::character varying NOT NULL,
    domain character varying(255) DEFAULT ''::character varying NOT NULL,
    dest_domain character varying(255) DEFAULT ''::character varying NOT NULL
);


--
-- Name: maillist_owners_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.maillist_owners_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: maillist_owners_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.maillist_owners_id_seq OWNED BY public.maillist_owners.id;


--
-- Name: maillists; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.maillists (
    id integer NOT NULL,
    address character varying(255) DEFAULT ''::character varying NOT NULL,
    domain character varying(255) DEFAULT ''::character varying NOT NULL,
    transport character varying(255) DEFAULT ''::character varying NOT NULL,
    accesspolicy character varying(30) DEFAULT ''::character varying NOT NULL,
    maxmsgsize bigint DEFAULT 0 NOT NULL,
    name character varying(255) DEFAULT ''::character varying NOT NULL,
    description text,
    mlid character varying(36) DEFAULT ''::character varying NOT NULL,
    is_newsletter smallint DEFAULT 0 NOT NULL,
    settings text,
    created timestamp without time zone DEFAULT (now())::timestamp without time zone NOT NULL,
    modified timestamp without time zone DEFAULT (now())::timestamp without time zone NOT NULL,
    expired timestamp without time zone DEFAULT '9999-12-31 01:01:01'::timestamp without time zone NOT NULL,
    active smallint DEFAULT 1 NOT NULL
);


--
-- Name: maillists_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.maillists_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: maillists_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.maillists_id_seq OWNED BY public.maillists.id;


--
-- Name: moderators; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.moderators (
    id integer NOT NULL,
    address character varying(255) DEFAULT ''::character varying NOT NULL,
    moderator character varying(255) DEFAULT ''::character varying NOT NULL,
    domain character varying(255) DEFAULT ''::character varying NOT NULL,
    dest_domain character varying(255) DEFAULT ''::character varying NOT NULL
);


--
-- Name: moderators_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.moderators_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: moderators_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.moderators_id_seq OWNED BY public.moderators.id;


--
-- Name: recipient_bcc_domain; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.recipient_bcc_domain (
    domain character varying(255) DEFAULT ''::character varying NOT NULL,
    bcc_address character varying(255) DEFAULT ''::character varying NOT NULL,
    created timestamp without time zone DEFAULT (now())::timestamp without time zone NOT NULL,
    modified timestamp without time zone DEFAULT (now())::timestamp without time zone NOT NULL,
    expired timestamp without time zone DEFAULT '9999-12-31 01:01:01'::timestamp without time zone NOT NULL,
    active smallint DEFAULT 1 NOT NULL
);


--
-- Name: recipient_bcc_user; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.recipient_bcc_user (
    username character varying(255) DEFAULT ''::character varying NOT NULL,
    bcc_address character varying(255) DEFAULT ''::character varying NOT NULL,
    domain character varying(255) DEFAULT ''::character varying NOT NULL,
    created timestamp without time zone DEFAULT (now())::timestamp without time zone NOT NULL,
    modified timestamp without time zone DEFAULT (now())::timestamp without time zone NOT NULL,
    expired timestamp without time zone DEFAULT '9999-12-31 01:01:01'::timestamp without time zone NOT NULL,
    active smallint DEFAULT 1 NOT NULL
);


--
-- Name: sender_bcc_domain; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sender_bcc_domain (
    domain character varying(255) DEFAULT ''::character varying NOT NULL,
    bcc_address character varying(255) DEFAULT ''::character varying NOT NULL,
    created timestamp without time zone DEFAULT (now())::timestamp without time zone NOT NULL,
    modified timestamp without time zone DEFAULT (now())::timestamp without time zone NOT NULL,
    expired timestamp without time zone DEFAULT '9999-12-31 01:01:01'::timestamp without time zone NOT NULL,
    active smallint DEFAULT 1 NOT NULL
);


--
-- Name: sender_bcc_user; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sender_bcc_user (
    username character varying(255) DEFAULT ''::character varying NOT NULL,
    bcc_address character varying(255) DEFAULT ''::character varying NOT NULL,
    domain character varying(255) DEFAULT ''::character varying NOT NULL,
    created timestamp without time zone DEFAULT (now())::timestamp without time zone NOT NULL,
    modified timestamp without time zone DEFAULT (now())::timestamp without time zone NOT NULL,
    expired timestamp without time zone DEFAULT '9999-12-31 01:01:01'::timestamp without time zone NOT NULL,
    active smallint DEFAULT 1 NOT NULL
);


--
-- Name: sender_relayhost; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sender_relayhost (
    id integer NOT NULL,
    account character varying(255) DEFAULT ''::character varying NOT NULL,
    relayhost character varying(255) DEFAULT ''::character varying NOT NULL
);


--
-- Name: sender_relayhost_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sender_relayhost_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: sender_relayhost_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sender_relayhost_id_seq OWNED BY public.sender_relayhost.id;


--
-- Name: share_folder; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.share_folder (
    from_user character varying(255) NOT NULL,
    to_user character varying(255) NOT NULL,
    dummy character(1)
);


--
-- Name: sogo_users; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.sogo_users AS
 SELECT username AS c_uid,
    username AS c_name,
    password AS c_password,
    name AS c_cn,
    username AS mail,
    domain,
    enablesogowebmail AS c_webmail,
    enablesogocalendar AS c_calendar,
    enablesogoactivesync AS c_activesync
   FROM public.mailbox
  WHERE ((enablesogo = 1) AND (active = 1));


--
-- Name: used_quota; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.used_quota (
    username character varying(255) NOT NULL,
    bytes bigint DEFAULT 0 NOT NULL,
    messages bigint DEFAULT 0 NOT NULL,
    domain character varying(255) DEFAULT ''::character varying NOT NULL
);


--
-- Name: deleted_mailboxes id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deleted_mailboxes ALTER COLUMN id SET DEFAULT nextval('public.deleted_mailboxes_id_seq'::regclass);


--
-- Name: forwardings id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.forwardings ALTER COLUMN id SET DEFAULT nextval('public.forwardings_id_seq'::regclass);


--
-- Name: maillist_owners id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.maillist_owners ALTER COLUMN id SET DEFAULT nextval('public.maillist_owners_id_seq'::regclass);


--
-- Name: maillists id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.maillists ALTER COLUMN id SET DEFAULT nextval('public.maillists_id_seq'::regclass);


--
-- Name: moderators id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.moderators ALTER COLUMN id SET DEFAULT nextval('public.moderators_id_seq'::regclass);


--
-- Name: sender_relayhost id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sender_relayhost ALTER COLUMN id SET DEFAULT nextval('public.sender_relayhost_id_seq'::regclass);


--
-- Name: admin admin_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin
    ADD CONSTRAINT admin_pkey PRIMARY KEY (username);


--
-- Name: alias_domain alias_domain_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alias_domain
    ADD CONSTRAINT alias_domain_pkey PRIMARY KEY (alias_domain);


--
-- Name: alias alias_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alias
    ADD CONSTRAINT alias_pkey PRIMARY KEY (address);


--
-- Name: anyone_shares anyone_shares_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.anyone_shares
    ADD CONSTRAINT anyone_shares_pkey PRIMARY KEY (from_user);


--
-- Name: deleted_mailboxes deleted_mailboxes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deleted_mailboxes
    ADD CONSTRAINT deleted_mailboxes_pkey PRIMARY KEY (id);


--
-- Name: domain_admins domain_admins_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.domain_admins
    ADD CONSTRAINT domain_admins_pkey PRIMARY KEY (username, domain);


--
-- Name: domain domain_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.domain
    ADD CONSTRAINT domain_pkey PRIMARY KEY (domain);


--
-- Name: forwardings forwardings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.forwardings
    ADD CONSTRAINT forwardings_pkey PRIMARY KEY (id);


--
-- Name: last_login last_login_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.last_login
    ADD CONSTRAINT last_login_pkey PRIMARY KEY (username, domain);


--
-- Name: mailbox mailbox_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mailbox
    ADD CONSTRAINT mailbox_pkey PRIMARY KEY (username);


--
-- Name: maillist_owners maillist_owners_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.maillist_owners
    ADD CONSTRAINT maillist_owners_pkey PRIMARY KEY (id);


--
-- Name: maillists maillists_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.maillists
    ADD CONSTRAINT maillists_pkey PRIMARY KEY (id);


--
-- Name: moderators moderators_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.moderators
    ADD CONSTRAINT moderators_pkey PRIMARY KEY (id);


--
-- Name: recipient_bcc_domain recipient_bcc_domain_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recipient_bcc_domain
    ADD CONSTRAINT recipient_bcc_domain_pkey PRIMARY KEY (domain);


--
-- Name: recipient_bcc_user recipient_bcc_user_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recipient_bcc_user
    ADD CONSTRAINT recipient_bcc_user_pkey PRIMARY KEY (username);


--
-- Name: sender_bcc_domain sender_bcc_domain_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sender_bcc_domain
    ADD CONSTRAINT sender_bcc_domain_pkey PRIMARY KEY (domain);


--
-- Name: sender_bcc_user sender_bcc_user_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sender_bcc_user
    ADD CONSTRAINT sender_bcc_user_pkey PRIMARY KEY (username);


--
-- Name: sender_relayhost sender_relayhost_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sender_relayhost
    ADD CONSTRAINT sender_relayhost_pkey PRIMARY KEY (id);


--
-- Name: share_folder share_folder_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.share_folder
    ADD CONSTRAINT share_folder_pkey PRIMARY KEY (from_user, to_user);


--
-- Name: used_quota used_quota_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.used_quota
    ADD CONSTRAINT used_quota_pkey PRIMARY KEY (username);


--
-- Name: idx_admin_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_admin_active ON public.admin USING btree (active);


--
-- Name: idx_admin_expired; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_admin_expired ON public.admin USING btree (expired);


--
-- Name: idx_admin_passwordlastchange; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_admin_passwordlastchange ON public.admin USING btree (passwordlastchange);


--
-- Name: idx_alias_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_alias_active ON public.alias USING btree (active);


--
-- Name: idx_alias_domain; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_alias_domain ON public.alias USING btree (domain);


--
-- Name: idx_alias_domain_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_alias_domain_active ON public.alias_domain USING btree (active);


--
-- Name: idx_alias_domain_target_domain; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_alias_domain_target_domain ON public.alias_domain USING btree (target_domain);


--
-- Name: idx_alias_expired; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_alias_expired ON public.alias USING btree (expired);


--
-- Name: idx_delete_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_delete_date ON public.deleted_mailboxes USING btree (delete_date);


--
-- Name: idx_deleted_mailboxes_admin; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_deleted_mailboxes_admin ON public.deleted_mailboxes USING btree (admin);


--
-- Name: idx_deleted_mailboxes_domain; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_deleted_mailboxes_domain ON public.deleted_mailboxes USING btree (domain);


--
-- Name: idx_deleted_mailboxes_timestamp; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_deleted_mailboxes_timestamp ON public.deleted_mailboxes USING btree ("timestamp");


--
-- Name: idx_deleted_mailboxes_username; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_deleted_mailboxes_username ON public.deleted_mailboxes USING btree (username);


--
-- Name: idx_domain_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_domain_active ON public.domain USING btree (active);


--
-- Name: idx_domain_admins_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_domain_admins_active ON public.domain_admins USING btree (active);


--
-- Name: idx_domain_admins_domain; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_domain_admins_domain ON public.domain_admins USING btree (domain);


--
-- Name: idx_domain_admins_username; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_domain_admins_username ON public.domain_admins USING btree (username);


--
-- Name: idx_domain_backupmx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_domain_backupmx ON public.domain USING btree (backupmx);


--
-- Name: idx_domain_expired; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_domain_expired ON public.domain USING btree (expired);


--
-- Name: idx_forwardings_address; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_forwardings_address ON public.forwardings USING btree (address);


--
-- Name: idx_forwardings_address_forwarding; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_forwardings_address_forwarding ON public.forwardings USING btree (address, forwarding);


--
-- Name: idx_forwardings_dest_domain; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_forwardings_dest_domain ON public.forwardings USING btree (dest_domain);


--
-- Name: idx_forwardings_domain; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_forwardings_domain ON public.forwardings USING btree (domain);


--
-- Name: idx_forwardings_forwarding; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_forwardings_forwarding ON public.forwardings USING btree (forwarding);


--
-- Name: idx_forwardings_is_alias; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_forwardings_is_alias ON public.forwardings USING btree (is_alias);


--
-- Name: idx_forwardings_is_forwarding; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_forwardings_is_forwarding ON public.forwardings USING btree (is_forwarding);


--
-- Name: idx_forwardings_is_list; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_forwardings_is_list ON public.forwardings USING btree (is_list);


--
-- Name: idx_forwardings_is_maillist; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_forwardings_is_maillist ON public.forwardings USING btree (is_maillist);


--
-- Name: idx_last_login_domain; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_last_login_domain ON public.last_login USING btree (domain);


--
-- Name: idx_last_login_imap; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_last_login_imap ON public.last_login USING btree (imap);


--
-- Name: idx_last_login_lda; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_last_login_lda ON public.last_login USING btree (lda);


--
-- Name: idx_last_login_pop3; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_last_login_pop3 ON public.last_login USING btree (pop3);


--
-- Name: idx_mailbox_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_active ON public.mailbox USING btree (active);


--
-- Name: idx_mailbox_department; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_department ON public.mailbox USING btree (department);


--
-- Name: idx_mailbox_domain; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_domain ON public.mailbox USING btree (domain);


--
-- Name: idx_mailbox_employeeid; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_employeeid ON public.mailbox USING btree (employeeid);


--
-- Name: idx_mailbox_enabledeliver; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_enabledeliver ON public.mailbox USING btree (enabledeliver);


--
-- Name: idx_mailbox_enabledoveadm; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_enabledoveadm ON public.mailbox USING btree (enabledoveadm);


--
-- Name: idx_mailbox_enabledsync; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_enabledsync ON public.mailbox USING btree (enabledsync);


--
-- Name: idx_mailbox_enableimap; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_enableimap ON public.mailbox USING btree (enableimap);


--
-- Name: idx_mailbox_enableimapsecured; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_enableimapsecured ON public.mailbox USING btree (enableimapsecured);


--
-- Name: idx_mailbox_enableimaptls; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_enableimaptls ON public.mailbox USING btree (enableimaptls);


--
-- Name: idx_mailbox_enableindexer_worker; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_enableindexer_worker ON public.mailbox USING btree ("enableindexer-worker");


--
-- Name: idx_mailbox_enableinternal; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_enableinternal ON public.mailbox USING btree (enableinternal);


--
-- Name: idx_mailbox_enablelda; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_enablelda ON public.mailbox USING btree (enablelda);


--
-- Name: idx_mailbox_enablelib_storage; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_enablelib_storage ON public.mailbox USING btree ("enablelib-storage");


--
-- Name: idx_mailbox_enablelmtp; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_enablelmtp ON public.mailbox USING btree (enablelmtp);


--
-- Name: idx_mailbox_enablemanagesieve; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_enablemanagesieve ON public.mailbox USING btree (enablemanagesieve);


--
-- Name: idx_mailbox_enablemanagesievesecured; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_enablemanagesievesecured ON public.mailbox USING btree (enablemanagesievesecured);


--
-- Name: idx_mailbox_enablepop3; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_enablepop3 ON public.mailbox USING btree (enablepop3);


--
-- Name: idx_mailbox_enablepop3secured; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_enablepop3secured ON public.mailbox USING btree (enablepop3secured);


--
-- Name: idx_mailbox_enablepop3tls; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_enablepop3tls ON public.mailbox USING btree (enablepop3tls);


--
-- Name: idx_mailbox_enablequota_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_enablequota_status ON public.mailbox USING btree ("enablequota-status");


--
-- Name: idx_mailbox_enablesieve; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_enablesieve ON public.mailbox USING btree (enablesieve);


--
-- Name: idx_mailbox_enablesievesecured; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_enablesievesecured ON public.mailbox USING btree (enablesievesecured);


--
-- Name: idx_mailbox_enablesievetls; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_enablesievetls ON public.mailbox USING btree (enablesievetls);


--
-- Name: idx_mailbox_enablesmtp; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_enablesmtp ON public.mailbox USING btree (enablesmtp);


--
-- Name: idx_mailbox_enablesmtpsecured; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_enablesmtpsecured ON public.mailbox USING btree (enablesmtpsecured);


--
-- Name: idx_mailbox_enablesogo; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_enablesogo ON public.mailbox USING btree (enablesogo);


--
-- Name: idx_mailbox_expired; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_expired ON public.mailbox USING btree (expired);


--
-- Name: idx_mailbox_isadmin; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_isadmin ON public.mailbox USING btree (isadmin);


--
-- Name: idx_mailbox_isglobaladmin; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_isglobaladmin ON public.mailbox USING btree (isglobaladmin);


--
-- Name: idx_mailbox_passwordlastchange; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mailbox_passwordlastchange ON public.mailbox USING btree (passwordlastchange);


--
-- Name: idx_maillist_owners_address_owner; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_maillist_owners_address_owner ON public.maillist_owners USING btree (address, owner);


--
-- Name: idx_maillist_owners_dest_domain; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_maillist_owners_dest_domain ON public.maillist_owners USING btree (dest_domain);


--
-- Name: idx_maillist_owners_domain; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_maillist_owners_domain ON public.maillist_owners USING btree (domain);


--
-- Name: idx_maillist_owners_owner; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_maillist_owners_owner ON public.maillist_owners USING btree (owner);


--
-- Name: idx_maillists_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_maillists_active ON public.maillists USING btree (active);


--
-- Name: idx_maillists_address; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_maillists_address ON public.maillists USING btree (address);


--
-- Name: idx_maillists_domain; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_maillists_domain ON public.maillists USING btree (domain);


--
-- Name: idx_maillists_is_newsletter; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_maillists_is_newsletter ON public.maillists USING btree (is_newsletter);


--
-- Name: idx_maillists_mlid; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_maillists_mlid ON public.maillists USING btree (mlid);


--
-- Name: idx_moderators_address; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_moderators_address ON public.moderators USING btree (address);


--
-- Name: idx_moderators_address_moderator; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_moderators_address_moderator ON public.moderators USING btree (address, moderator);


--
-- Name: idx_moderators_dest_domain; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_moderators_dest_domain ON public.moderators USING btree (dest_domain);


--
-- Name: idx_moderators_domain; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_moderators_domain ON public.moderators USING btree (domain);


--
-- Name: idx_moderators_moderator; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_moderators_moderator ON public.moderators USING btree (moderator);


--
-- Name: idx_recipient_bcc_domain_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recipient_bcc_domain_active ON public.recipient_bcc_domain USING btree (active);


--
-- Name: idx_recipient_bcc_domain_bcc_address; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recipient_bcc_domain_bcc_address ON public.recipient_bcc_domain USING btree (bcc_address);


--
-- Name: idx_recipient_bcc_domain_expired; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recipient_bcc_domain_expired ON public.recipient_bcc_domain USING btree (expired);


--
-- Name: idx_recipient_bcc_user_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recipient_bcc_user_active ON public.recipient_bcc_user USING btree (active);


--
-- Name: idx_recipient_bcc_user_bcc_address; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recipient_bcc_user_bcc_address ON public.recipient_bcc_user USING btree (bcc_address);


--
-- Name: idx_recipient_bcc_user_expired; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recipient_bcc_user_expired ON public.recipient_bcc_user USING btree (expired);


--
-- Name: idx_sender_bcc_domain_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sender_bcc_domain_active ON public.sender_bcc_domain USING btree (active);


--
-- Name: idx_sender_bcc_domain_bcc_address; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sender_bcc_domain_bcc_address ON public.sender_bcc_domain USING btree (bcc_address);


--
-- Name: idx_sender_bcc_domain_expired; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sender_bcc_domain_expired ON public.sender_bcc_domain USING btree (expired);


--
-- Name: idx_sender_bcc_user_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sender_bcc_user_active ON public.sender_bcc_user USING btree (active);


--
-- Name: idx_sender_bcc_user_bcc_address; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sender_bcc_user_bcc_address ON public.sender_bcc_user USING btree (bcc_address);


--
-- Name: idx_sender_bcc_user_domain; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sender_bcc_user_domain ON public.sender_bcc_user USING btree (domain);


--
-- Name: idx_sender_bcc_user_expired; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sender_bcc_user_expired ON public.sender_bcc_user USING btree (expired);


--
-- Name: idx_sender_relayhost_account; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_sender_relayhost_account ON public.sender_relayhost USING btree (account);


--
-- Name: idx_share_folder_from_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_share_folder_from_user ON public.share_folder USING btree (from_user);


--
-- Name: idx_share_folder_to_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_share_folder_to_user ON public.share_folder USING btree (to_user);


--
-- Name: idx_used_quota_domain; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_used_quota_domain ON public.used_quota USING btree (domain);


--
-- Name: used_quota mergequota; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER mergequota BEFORE INSERT ON public.used_quota FOR EACH ROW EXECUTE FUNCTION public.merge_quota();


--
-- PostgreSQL database dump complete
--



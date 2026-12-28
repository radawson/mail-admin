-- CreateTable
CREATE TABLE "MailboxArchive" (
    "username" TEXT NOT NULL,
    "deletedId" INTEGER,
    "name" TEXT NOT NULL DEFAULT '',
    "quota" INTEGER NOT NULL DEFAULT 0,
    "forwards" JSONB NOT NULL,
    "savedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MailboxArchive_pkey" PRIMARY KEY ("username")
);

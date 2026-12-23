package com.threadmark.app.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.TypeConverters
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

@Database(
    entities = [
        ProjectEntity::class,
        SourceEntity::class,
        PassageEntity::class,
        BriefSectionEntity::class,
        BriefBlockEntity::class,
        PendingBriefDiffEntity::class,
        BriefSnapshotEntity::class,
        ContradictionEntity::class,
        BlindSpotEntity::class,
        ComparisonMatrixEntity::class,
        ChatMessageEntity::class,
        SyncTaskEntity::class,
        CachedSearchEntity::class,
    ],
    version = 2,
    exportSchema = true,
)
@TypeConverters(EnumConverters::class)
abstract class ThreadmarkDatabase : RoomDatabase() {
    abstract fun dao(): ThreadmarkDao

    companion object {
        private const val DB_NAME = "threadmark_offline.db"

        val MIGRATION_1_2 = object : Migration(1, 2) {
            override fun migrate(db: SupportSQLiteDatabase) {
                db.execSQL(
                    """
                    CREATE TABLE IF NOT EXISTS `cached_searches` (
                        `normalizedQuery` TEXT NOT NULL,
                        `displayQuery` TEXT NOT NULL,
                        `resultsJson` TEXT NOT NULL,
                        `providerSummary` TEXT NOT NULL,
                        `resultCount` INTEGER NOT NULL,
                        `searchedAt` INTEGER NOT NULL,
                        `lastOpenedAt` INTEGER NOT NULL,
                        PRIMARY KEY(`normalizedQuery`)
                    )
                    """.trimIndent()
                )
            }
        }

        fun create(context: Context): ThreadmarkDatabase {
            val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
            lateinit var instance: ThreadmarkDatabase

            val callback = object : Callback() {
                override fun onCreate(db: SupportSQLiteDatabase) {
                    super.onCreate(db)
                    installFts5Safely(db)
                    scope.launch {
                        SeedData.populate(instance.dao())
                    }
                }

                override fun onOpen(db: SupportSQLiteDatabase) {
                    super.onOpen(db)
                    installFts5Safely(db)
                }
            }

            instance = Room.databaseBuilder(context.applicationContext, ThreadmarkDatabase::class.java, DB_NAME)
                .addMigrations(MIGRATION_1_2)
                .addCallback(callback)
                .fallbackToDestructiveMigration()
                .build()
            return instance
        }

        private fun installFts5Safely(db: SupportSQLiteDatabase) {
            runCatching {
                db.execSQL(
                    """
                    CREATE VIRTUAL TABLE IF NOT EXISTS passages_fts USING fts5(
                        passageId UNINDEXED,
                        text,
                        userNote,
                        tokenize='unicode61'
                    )
                    """.trimIndent()
                )
                db.execSQL(
                    """
                    CREATE TRIGGER IF NOT EXISTS passages_ai AFTER INSERT ON passages BEGIN
                        INSERT INTO passages_fts(passageId, text, userNote)
                        VALUES (new.id, new.text, COALESCE(new.userNote, ''));
                    END
                    """.trimIndent()
                )
                db.execSQL(
                    """
                    CREATE TRIGGER IF NOT EXISTS passages_ad AFTER DELETE ON passages BEGIN
                        DELETE FROM passages_fts WHERE passageId = old.id;
                    END
                    """.trimIndent()
                )
                db.execSQL(
                    """
                    CREATE TRIGGER IF NOT EXISTS passages_au AFTER UPDATE ON passages BEGIN
                        DELETE FROM passages_fts WHERE passageId = old.id;
                        INSERT INTO passages_fts(passageId, text, userNote)
                        VALUES (new.id, new.text, COALESCE(new.userNote, ''));
                    END
                    """.trimIndent()
                )
            }
        }
    }
}

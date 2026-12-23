package com.threadmark.app.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.CloudQueue
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.threadmark.app.data.local.CredibilityTier
import com.threadmark.app.data.local.FetchStatus
import com.threadmark.app.data.local.SupportStatus
import com.threadmark.app.ui.theme.LocalSemanticColors

@Composable
fun StatusPill(text: String, fg: Color, bg: Color, border: Color = fg.copy(alpha = 0.35f)) {
    Surface(
        shape = RoundedCornerShape(6.dp),
        color = bg,
        border = BorderStroke(1.dp, border),
    ) {
        Text(
            text = text,
            color = fg,
            fontSize = 10.sp,
            fontWeight = FontWeight.SemiBold,
            fontFamily = FontFamily.Monospace,
            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
        )
    }
}

@Composable
fun CredibilityBadge(tier: CredibilityTier) {
    val sem = LocalSemanticColors.current
    val (label, fg, bg) = when (tier) {
        CredibilityTier.PRIMARY -> Triple("Primary / Paper", sem.teal, sem.tealBg)
        CredibilityTier.OFFICIAL_DOCS -> Triple("Official Docs", sem.teal, sem.tealBg)
        CredibilityTier.NEWS -> Triple("News Report", sem.indigo, sem.indigoBg)
        CredibilityTier.COMMUNITY -> Triple("Community", sem.ink.copy(alpha = 0.85f), sem.surfaceSubtle)
        CredibilityTier.COMMERCIAL -> Triple("Commercial", sem.coral, sem.coralBg)
        CredibilityTier.UNKNOWN -> Triple("Unclassified", sem.muted, sem.surfaceSubtle)
    }
    StatusPill(label, fg, bg)
}

@Composable
fun FetchStatusBadge(status: FetchStatus) {
    val sem = LocalSemanticColors.current
    val (label, fg, icon) = when (status) {
        FetchStatus.OFFLINE_READY -> Triple("Offline Ready", sem.teal, Icons.Filled.CheckCircle)
        FetchStatus.QUEUED_OFFLINE -> Triple("Queued Offline", sem.indigo, Icons.Filled.CloudQueue)
        FetchStatus.SAVING -> Triple("Saving…", sem.amber, Icons.Filled.CloudQueue)
        FetchStatus.NEEDS_MANUAL_PASTE -> Triple("Paste Needed", sem.amber, Icons.Filled.Warning)
        FetchStatus.FAILED -> Triple("Failed", sem.coral, Icons.Filled.Warning)
    }
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(3.dp)) {
        Icon(icon, contentDescription = null, tint = fg, modifier = Modifier.size(12.dp))
        Text(label, fontSize = 10.5.sp, fontWeight = FontWeight.Medium, color = fg)
    }
}

@Composable
fun SupportBadge(status: SupportStatus) {
    val sem = LocalSemanticColors.current
    when (status) {
        SupportStatus.NEEDS_SOURCE -> StatusPill("Needs Source", sem.amber, sem.amberBg)
        SupportStatus.INFERRED -> StatusPill("Inferred", sem.indigo, sem.indigoBg)
        SupportStatus.SUPPORTED -> Unit
    }
}

@Composable
fun CitationBadge(
    label: String,
    onClick: () -> Unit,
) {
    val sem = LocalSemanticColors.current
    Text(
        text = "[$label]",
        color = sem.amber,
        fontSize = 11.sp,
        fontFamily = FontFamily.Monospace,
        fontWeight = FontWeight.Bold,
        style = MaterialTheme.typography.labelSmall,
        modifier = Modifier
            .background(sem.amberBg, RoundedCornerShape(4.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 5.dp, vertical = 2.dp),
    )
}

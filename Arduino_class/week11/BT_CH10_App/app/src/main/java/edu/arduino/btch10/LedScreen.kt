package edu.arduino.btch10

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.SnackbarResult
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.material3.dynamicLightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.testTagsAsResourceId
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle

private val LedOnColor = Color(0xFF2E7D32)
private val LedOffColor = Color(0xFFC62828)
private val LedUnknownColor = Color(0xFF757575)

@Composable
fun AppTheme(content: @Composable () -> Unit) {
    // minSdk 31 一定支援 Material You 動態配色，跟隨系統淺色／深色
    val ctx = LocalContext.current
    val scheme = if (isSystemInDarkTheme()) dynamicDarkColorScheme(ctx) else dynamicLightColorScheme(ctx)
    MaterialTheme(colorScheme = scheme, content = content)
}

@OptIn(ExperimentalComposeUiApi::class)
@Composable
fun LedScreen(
    vm: LedViewModel,
    onScan: () -> Unit,
    onVoice: () -> Unit,
    onOpenSettings: () -> Unit,
) {
    val ui by vm.ui.collectAsStateWithLifecycle()
    val snackbar = remember { SnackbarHostState() }

    LaunchedEffect(Unit) {
        vm.messages.collect { m ->
            val result = snackbar.showSnackbar(
                message = m.text,
                actionLabel = m.action?.label,
                duration = if (m.action != null) SnackbarDuration.Long else SnackbarDuration.Short,
            )
            if (result == SnackbarResult.ActionPerformed && m.action == MsgAction.OPEN_SETTINGS) onOpenSettings()
        }
    }

    Scaffold(
        modifier = Modifier.semantics { testTagsAsResourceId = true },
        topBar = { TopBar(ui.ble, onCancel = vm::disconnect) },
        snackbarHost = { SnackbarHost(snackbar) },
    ) { padding ->
        Box(
            Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 20.dp),
        ) {
            when (val ble = ui.ble) {
                is BleState.Ready -> ConnectedPanel(ui, vm, onVoice)
                is BleState.Connecting -> CenterNote("正在連線 ${ble.device.name}…")
                is BleState.Scanning -> ScanPanel(ble.devices, scanning = true, onScan, vm::connect)
                is BleState.Idle -> ScanPanel(emptyList(), scanning = false, onScan, vm::connect)
            }
        }
    }
}

@Composable
private fun TopBar(ble: BleState, onCancel: () -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .windowInsetsPadding(WindowInsets.statusBars)
            .padding(horizontal = 20.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text("BT_CH10", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
        Spacer(Modifier.weight(1f))
        val (label, color) = when (ble) {
            is BleState.Idle -> "未連線" to Color(0xFF757575)
            is BleState.Scanning -> "掃描中…" to Color(0xFF1565C0)
            is BleState.Connecting -> "連線中…" to Color(0xFFF9A825)
            is BleState.Ready -> "已連線 · ${ble.device.name}" to LedOnColor
        }
        Surface(shape = RoundedCornerShape(50), color = color) {
            Text(
                label,
                modifier = Modifier
                    .testTag("status")
                    .padding(horizontal = 12.dp, vertical = 6.dp),
                color = Color.White,
                style = MaterialTheme.typography.labelLarge,
            )
        }
        when (ble) {
            is BleState.Connecting -> TextButton(onCancel, Modifier.testTag("cancel")) { Text("取消") }
            is BleState.Ready -> TextButton(onCancel, Modifier.testTag("disconnect")) { Text("斷開") }
            else -> {}
        }
    }
}

@Composable
private fun ScanPanel(
    devices: List<FoundDevice>,
    scanning: Boolean,
    onScan: () -> Unit,
    onPick: (FoundDevice) -> Unit,
) {
    Column(Modifier.fillMaxSize()) {
        Spacer(Modifier.height(8.dp))
        Button(
            onClick = onScan,
            enabled = !scanning,
            modifier = Modifier
                .fillMaxWidth()
                .height(56.dp)
                .testTag("scan"),
        ) { Text(if (scanning) "掃描中…" else "掃描裝置", style = MaterialTheme.typography.titleMedium) }
        Spacer(Modifier.height(12.dp))
        if (scanning) LinearProgressIndicator(Modifier.fillMaxWidth())
        Spacer(Modifier.height(12.dp))
        if (devices.isEmpty()) {
            Text(
                if (scanning) "正在尋找 BT_CH10 裝置…" else "按「掃描裝置」尋找板子。\n找不到時：確認板子已通電，且 nRF Connect 已斷開。",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(devices, key = { it.address }) { d ->
                Card(
                    onClick = { onPick(d) },
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("device_${d.address}"),
                ) {
                    Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(d.name, style = MaterialTheme.typography.titleMedium)
                            Text(d.address, style = MaterialTheme.typography.bodySmall)
                        }
                        Text("${d.rssi} dBm", style = MaterialTheme.typography.labelLarge)
                    }
                }
            }
        }
    }
}

@Composable
private fun ConnectedPanel(ui: UiState, vm: LedViewModel, onVoice: () -> Unit) {
    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState()),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Spacer(Modifier.height(24.dp))
        LedButton(ledOn = ui.ledOn, writing = ui.writing, onClick = vm::toggle)
        Spacer(Modifier.height(28.dp))
        FilledTonalButton(
            onClick = onVoice,
            enabled = !ui.writing,
            modifier = Modifier
                .height(52.dp)
                .testTag("voice"),
        ) {
            Icon(painterResource(R.drawable.ic_mic), contentDescription = null)
            Spacer(Modifier.width(8.dp))
            Text("語音控制", style = MaterialTheme.typography.titleMedium)
        }
        Text(
            ui.lastHeard?.let { "聽到：「$it」" } ?: "說「開」或「關」",
            modifier = Modifier.padding(top = 6.dp),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Spacer(Modifier.height(28.dp))
        StudentCard(ui.lastCode, ui.lastStudentId, onRepeat = vm::repeatStudentId)
        Spacer(Modifier.height(24.dp))
    }
}

@Composable
private fun LedButton(ledOn: Boolean?, writing: Boolean, onClick: () -> Unit) {
    val (color, label) = when (ledOn) {
        true -> LedOnColor to "LED 開"
        false -> LedOffColor to "LED 關"
        null -> LedUnknownColor to "點一下開燈"
    }
    Box(
        Modifier
            .size(180.dp)
            .alpha(if (writing) 0.6f else 1f)
            .background(color, CircleShape)
            .clickable(enabled = !writing, onClick = onClick)
            .testTag("led"),
        contentAlignment = Alignment.Center,
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Icon(
                painterResource(R.drawable.ic_bulb),
                contentDescription = null,
                tint = if (ledOn == true) Color(0xFFFFEB3B) else Color.White,
                modifier = Modifier.size(56.dp),
            )
            Spacer(Modifier.height(8.dp))
            Text(label, color = Color.White, style = MaterialTheme.typography.titleLarge)
        }
        if (writing) CircularProgressIndicator(Modifier.size(180.dp), color = Color.White, strokeWidth = 3.dp)
    }
}

@Composable
private fun StudentCard(code: Int?, studentId: String?, onRepeat: () -> Unit) {
    Card(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(20.dp)) {
            Text("學號播報", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.primary)
            Spacer(Modifier.height(8.dp))
            if (studentId == null) {
                Text(
                    "撥動板子上的開關或按 BOOT 鍵",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            } else {
                Text("編號 $code", style = MaterialTheme.typography.bodyMedium)
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        studentId,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("student_id"),
                        style = MaterialTheme.typography.headlineMedium,
                        fontWeight = FontWeight.Bold,
                    )
                    TextButton(onRepeat, Modifier.testTag("repeat")) { Text("再唸一次") }
                }
            }
        }
    }
}

@Composable
private fun CenterNote(text: String) {
    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            CircularProgressIndicator()
            Spacer(Modifier.height(16.dp))
            Text(text, style = MaterialTheme.typography.bodyLarge)
        }
    }
}

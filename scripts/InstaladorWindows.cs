// Entrega local 1.3.0 (15/11/2026), reemplazada por la publicación web en Railway (CC-08). Se conserva por historia; ya no es la forma de publicar PASO.
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Threading.Tasks;
using System.Windows.Forms;

internal static class Instalador
{
    internal const string NodeVersion = "24.22.3";
    private const string NodeX64Hash = "4a1ab5bdec5434bae58efae6c3e5077a011f6f1e76d2b47b7b10af043f7db545";
    private const string NodeArm64Hash = "6f36bfd098e103dc221ef9632c470a0879be88096c542d93c8802146d028da77";
    private static readonly Version NodeMinimo = new Version(22, 14, 0);

    [DllImport("kernel32.dll")]
    private static extern bool IsWow64Process2(IntPtr process, out ushort processMachine, out ushort nativeMachine);

    [STAThread]
    private static int Main(string[] args)
    {
        if (args.Length == 2 && args[0] == "--destino")
        {
            try
            {
                Preparar(args[1], false, delegate { });
                return 0;
            }
            catch (Exception error)
            {
                Console.Error.WriteLine(error.Message);
                return 1;
            }
        }
        if (args.Length != 0) return 2;
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new VentanaInstalador());
        return 0;
    }

    internal static string Preparar(string carpeta, bool instalarNode, Action<string> informar)
    {
        if (String.IsNullOrWhiteSpace(carpeta)) throw new IOException("Selecciona una carpeta de destino.");
        string raiz = Path.GetFullPath(carpeta.Trim());
        string destino = Path.Combine(raiz, "PASO-ERP");
        if (Directory.Exists(destino) || File.Exists(destino))
            throw new IOException("Ya existe " + destino + ". Selecciona otra carpeta para conservar la instalación existente.");

        using (Stream paquete = Assembly.GetExecutingAssembly().GetManifestResourceStream("PASO.ERP.Fuente"))
        {
            VerificarHash(paquete, DatosPaquete.Sha256, "el código fuente de PASO ERP");
            paquete.Position = 0;
            Directory.CreateDirectory(raiz);
            string temporal = Path.Combine(raiz, ".paso-instalar-" + Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(temporal);
            try
            {
                informar("Copiando y verificando los archivos de PASO ERP…");
                ZipFileExtraer(paquete, temporal);
                string proyecto = Path.Combine(temporal, "PASO-ERP");
                if (!File.Exists(Path.Combine(proyecto, "package.json")) ||
                    !File.Exists(Path.Combine(proyecto, "server", "server.mjs")))
                    throw new IOException("El paquete de PASO ERP está incompleto.");

                informar("Comprobando Node.js, npm y SQLite…");
                if (!NodeDisponible())
                {
                    if (!instalarNode) throw new IOException("Se requiere una instalación compatible de Node.js. Abre el instalador sin argumentos.");
                    InstalarNode(informar);
                }

                // El movimiento final falla si otra instalación ocupó el destino.
                Directory.Move(proyecto, destino);
            }
            finally
            {
                Directory.Delete(temporal, true);
            }
        }
        return destino;
    }

    private static void ZipFileExtraer(Stream paquete, string temporal)
    {
        string prefijo = Path.Combine(temporal, "PASO-ERP") + Path.DirectorySeparatorChar;
        using (var zip = new ZipArchive(paquete, ZipArchiveMode.Read, true))
        {
            foreach (ZipArchiveEntry entrada in zip.Entries)
            {
                string archivo = Path.GetFullPath(Path.Combine(temporal, entrada.FullName));
                if (!archivo.StartsWith(prefijo, StringComparison.OrdinalIgnoreCase))
                    throw new IOException("Ruta inesperada en el paquete de PASO ERP.");
                if (entrada.Name.Length == 0)
                {
                    Directory.CreateDirectory(archivo);
                    continue;
                }
                Directory.CreateDirectory(Path.GetDirectoryName(archivo));
                entrada.ExtractToFile(archivo, false);
            }
        }
    }

    private static void VerificarHash(Stream archivo, string esperado, string descripcion)
    {
        if (archivo == null) throw new IOException("Falta " + descripcion + ".");
        using (SHA256 sha = SHA256.Create())
        {
            string actual = BitConverter.ToString(sha.ComputeHash(archivo)).Replace("-", "");
            if (!String.Equals(actual, esperado, StringComparison.OrdinalIgnoreCase))
                throw new IOException("El SHA-256 de " + descripcion + " no coincide. Extrae de nuevo el ZIP original.");
        }
    }

    private static bool NodeDisponible()
    {
        string paths = String.Join(";", new[] {
            Environment.GetEnvironmentVariable("Path"),
            Environment.GetEnvironmentVariable("Path", EnvironmentVariableTarget.Machine),
            Environment.GetEnvironmentVariable("Path", EnvironmentVariableTarget.User),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "nodejs")
        });
        var revisadas = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (string parte in paths.Split(';'))
        {
            string carpeta = Environment.ExpandEnvironmentVariables(parte.Trim().Trim('"'));
            if (!Path.IsPathRooted(carpeta) || !revisadas.Add(carpeta)) continue;
            string node = Path.Combine(carpeta, "node.exe");
            if (!File.Exists(node) || !File.Exists(Path.Combine(carpeta, "npm.cmd"))) continue;
            try
            {
                var inicio = new ProcessStartInfo(node, "-e \"const s=require('node:sqlite');new s.DatabaseSync(':memory:').close();process.stdout.write(process.versions.node)\"")
                {
                    UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true,
                    WorkingDirectory = Environment.SystemDirectory
                };
                using (Process proceso = Process.Start(inicio))
                {
                    if (!proceso.WaitForExit(5000))
                    {
                        proceso.Kill();
                        continue;
                    }
                    Version version;
                    if (proceso.ExitCode == 0 && Version.TryParse(proceso.StandardOutput.ReadToEnd(), out version) && version >= NodeMinimo)
                        return true;
                }
            }
            catch (Win32Exception) { }
            catch (IOException) { }
        }
        return false;
    }

    private static void InstalarNode(Action<string> informar)
    {
        if (!Environment.Is64BitOperatingSystem)
            throw new IOException("El paquete incluye instaladores de Node.js para Windows de 64 bits.");
        ushort arquitectura = 0;
        try
        {
            ushort proceso;
            using (Process actual = Process.GetCurrentProcess())
                IsWow64Process2(actual.Handle, out proceso, out arquitectura);
        }
        catch (EntryPointNotFoundException) { }

        bool arm64 = arquitectura == 0xAA64;
        string nombre = "node-v" + NodeVersion + (arm64 ? "-arm64.msi" : "-x64.msi");
        string msi = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "requisitos", nombre);
        if (!File.Exists(msi))
            throw new IOException("Falta requisitos\\" + nombre + ". Extrae todo el ZIP antes de instalar.");

        // Mantener el archivo abierto para lectura evita cambios durante la verificación e instalación.
        using (FileStream archivo = File.Open(msi, FileMode.Open, FileAccess.Read, FileShare.Read))
        {
            VerificarHash(archivo, arm64 ? NodeArm64Hash : NodeX64Hash, nombre);
            informar("Instalando Node.js " + NodeVersion + ". Atiende el aviso de Windows si aparece.");
            string windowsInstaller = Path.Combine(Environment.SystemDirectory, "msiexec.exe");
            var inicio = new ProcessStartInfo(windowsInstaller, "/i \"" + msi + "\" /passive /norestart")
            {
                UseShellExecute = true,
                WorkingDirectory = Environment.SystemDirectory
            };
            using (Process proceso = Process.Start(inicio))
            {
                proceso.WaitForExit();
                if (proceso.ExitCode == 1602) throw new IOException("Se canceló la instalación de Node.js.");
                if (proceso.ExitCode == 3010)
                    throw new IOException("Windows requiere reiniciar para aplicar Node.js. Reinicia y vuelve a abrir este instalador.");
                if (proceso.ExitCode != 0)
                    throw new IOException("Windows Installer no pudo instalar Node.js. Código " + proceso.ExitCode + ".");
            }
        }
        if (!NodeDisponible())
            throw new IOException("No se pudo confirmar Node.js con npm y SQLite. Abre una terminal nueva y ejecuta node --version.");
    }
}

internal sealed class VentanaInstalador : Form
{
    private readonly TextBox carpeta = new TextBox();
    private readonly Label estado = new Label();
    private readonly Button instalar = new Button();
    private readonly Button elegir = new Button();
    private bool instalando;

    internal VentanaInstalador()
    {
        Text = "Instalar PASO ERP " + DatosPaquete.Version;
        StartPosition = FormStartPosition.CenterScreen;
        AutoScaleMode = AutoScaleMode.Font;
        Font = new Font("Segoe UI", 10F);
        ClientSize = new Size(590, 270);
        MinimumSize = new Size(530, 310);

        var panel = new TableLayoutPanel { Dock = DockStyle.Fill, Padding = new Padding(22), ColumnCount = 2, RowCount = 5 };
        panel.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        panel.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
        panel.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        panel.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        panel.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        panel.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        panel.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        Controls.Add(panel);

        var titulo = new Label { Text = "Instalar PASO ERP", Font = new Font(Font, FontStyle.Bold), AutoSize = true, Margin = new Padding(0, 0, 0, 11) };
        var instrucciones = new Label
        {
            Text = "Elige dónde crear la carpeta PASO-ERP. Si falta una versión compatible de Node.js, se instalará la incluida en el paquete.",
            AutoSize = true, MaximumSize = new Size(470, 0), Margin = new Padding(0, 0, 0, 13)
        };
        panel.Controls.Add(titulo, 0, 0);
        panel.Controls.Add(instrucciones, 0, 1);
        panel.SetColumnSpan(titulo, 2);
        panel.SetColumnSpan(instrucciones, 2);

        carpeta.Text = Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments);
        carpeta.Dock = DockStyle.Fill;
        carpeta.AccessibleName = "Carpeta de destino";
        elegir.Text = "Elegir carpeta";
        elegir.AutoSize = true;
        elegir.Click += delegate
        {
            using (var dialogo = new FolderBrowserDialog { SelectedPath = carpeta.Text, Description = "Selecciona dónde crear la carpeta PASO-ERP." })
                if (dialogo.ShowDialog(this) == DialogResult.OK) carpeta.Text = dialogo.SelectedPath;
        };
        panel.Controls.Add(carpeta, 0, 2);
        panel.Controls.Add(elegir, 1, 2);

        estado.Text = "Abre una terminal en PASO-ERP al terminar y ejecuta npm start.";
        estado.Dock = DockStyle.Fill;
        estado.Margin = new Padding(0, 12, 0, 5);
        estado.AccessibleName = "Estado de instalación";
        panel.Controls.Add(estado, 0, 3);
        panel.SetColumnSpan(estado, 2);

        instalar.Text = "Instalar";
        instalar.AutoSize = true;
        instalar.Click += Instalar;
        panel.Controls.Add(instalar, 1, 4);
        AcceptButton = instalar;
        FormClosing += delegate(object sender, FormClosingEventArgs args) { args.Cancel = instalando; };
    }

    private async void Instalar(object sender, EventArgs args)
    {
        string ruta = carpeta.Text;
        var progreso = new Progress<string>(mensaje => estado.Text = mensaje);
        instalando = true;
        instalar.Enabled = elegir.Enabled = carpeta.Enabled = false;
        bool terminado = false;
        try
        {
            string destino = await Task.Run(() => Instalador.Preparar(ruta, true, ((IProgress<string>)progreso).Report));
            estado.Text = "Instalación lista.";
            MessageBox.Show(this, "Archivos instalados en:\n" + destino + "\n\nAbre una terminal nueva en esa carpeta, ejecuta npm start y visita http://127.0.0.1:3100.",
                "Instalación lista", MessageBoxButtons.OK, MessageBoxIcon.Information);
            terminado = true;
        }
        catch (Exception error)
        {
            estado.Text = "La instalación no terminó.";
            MessageBox.Show(this, error.Message, "Instalación de PASO ERP", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
        finally
        {
            instalando = false;
            instalar.Enabled = elegir.Enabled = carpeta.Enabled = true;
        }
        if (terminado) Close();
    }
}

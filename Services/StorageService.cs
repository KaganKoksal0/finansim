using Microsoft.JSInterop;
using System.Text.Json;

namespace Finansim.Services
{
    public class StorageService
    {
        private readonly IJSRuntime _js;

        private readonly JsonSerializerOptions _options = new()
        {
            PropertyNameCaseInsensitive = true
        };

        public StorageService(IJSRuntime js)
        {
            _js = js;
        }

        // Veri kaydetme
        public async Task SaveAsync<T>(string key, T data)
        {
            string json = JsonSerializer.Serialize(data, _options);

            try
            {
                await _js.InvokeVoidAsync(
                    "financeStorage.save",
                    key,
                    json
                );
            }
            catch (JSException)
            {
                throw;
            }
        }

        // Veri yükleme
        public async Task<T?> LoadAsync<T>(string key)
        {
            string? json;

            try
            {
                json = await _js.InvokeAsync<string?>(
                    "financeStorage.load",
                    key
                );
            }
            catch (JSException)
            {
                throw;
            }

            if (string.IsNullOrEmpty(json))
                return default;

            return JsonSerializer.Deserialize<T>(json, _options);
        }

        // Veri silme
        public async Task DeleteAsync(string key)
        {
            try
            {
                await _js.InvokeVoidAsync(
                    "financeStorage.delete",
                    key
                );
            }
            catch (JSException)
            {
                throw;
            }
        }

        // Yedek dışa aktarma
        public async Task<string> ExportBackupAsync()
        {
            try
            {
                return await _js.InvokeAsync<string>(
                    "financeStorage.exportBackup"
                );
            }
            catch (JSException)
            {
                throw;
            }
        }

        // Yedek içe aktarma
        public async Task ImportBackupAsync(Dictionary<string, string> rawData)
        {
            try
            {
                await _js.InvokeVoidAsync(
                    "financeStorage.importBackup",
                    rawData
                );
            }
            catch (JSException)
            {
                throw;
            }
        }

        // Yedek dosyasını indirme
        public async Task DownloadBackupAsync(string backupJson, string fileName)
        {
            try
            {
                await _js.InvokeVoidAsync(
                    "financeStorage.downloadBackup",
                    backupJson,
                    fileName
                );
            }
            catch (JSException)
            {
                throw;
            }
        }
    }
}
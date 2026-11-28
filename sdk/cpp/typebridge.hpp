#pragma once

#include <curl/curl.h>
#include <nlohmann/json.hpp>
#include <stdexcept>
#include <string>

namespace typebridge {
using nlohmann::json;

class Client {
 public:
  Client(std::string base_url, std::string api_key)
      : base_url_(strip_slash(std::move(base_url))), api_key_(std::move(api_key)) {
    curl_global_init(CURL_GLOBAL_DEFAULT);
  }

  json serialize(const json& data, const std::string& destination,
                 const json& hints = json::object()) const {
    return post("/serialize", {{"data", data}, {"sourceLanguage", "C++"},
                                {"destinationLanguage", destination}, {"hints", hints}});
  }

  json deserialize(const json& envelope) const {
    return post("/deserialize", {{"envelope", envelope}}).at("data");
  }

  json validate(const json& data, const std::string& schema_id) const {
    return post("/validate", {{"data", data}, {"schemaId", schema_id}});
  }

 private:
  std::string base_url_;
  std::string api_key_;

  static std::string strip_slash(std::string value) {
    while (!value.empty() && value.back() == '/') value.pop_back();
    return value;
  }

  static size_t collect(char* data, size_t size, size_t count, void* target) {
    static_cast<std::string*>(target)->append(data, size * count);
    return size * count;
  }

  json post(const std::string& path, const json& payload) const {
    CURL* curl = curl_easy_init();
    if (!curl) throw std::runtime_error("Unable to initialize libcurl");
    std::string response;
    const std::string body = payload.dump();
    const std::string url = base_url_ + path;
    const std::string authorization = "Authorization: Bearer " + api_key_;
    struct curl_slist* headers = nullptr;
    headers = curl_slist_append(headers, "Content-Type: application/json");
    headers = curl_slist_append(headers, authorization.c_str());
    curl_easy_setopt(curl, CURLOPT_URL, url.c_str());
    curl_easy_setopt(curl, CURLOPT_HTTPHEADER, headers);
    curl_easy_setopt(curl, CURLOPT_POSTFIELDS, body.c_str());
    curl_easy_setopt(curl, CURLOPT_WRITEFUNCTION, collect);
    curl_easy_setopt(curl, CURLOPT_WRITEDATA, &response);
    const CURLcode result = curl_easy_perform(curl);
    long status = 0;
    curl_easy_getinfo(curl, CURLINFO_RESPONSE_CODE, &status);
    curl_slist_free_all(headers);
    curl_easy_cleanup(curl);
    if (result != CURLE_OK) throw std::runtime_error(curl_easy_strerror(result));
    json parsed = json::parse(response);
    if (status >= 400) throw std::runtime_error("TypeBridge HTTP " + std::to_string(status) + ": " + parsed.value("error", "request failed"));
    return parsed;
  }
};
}  // namespace typebridge
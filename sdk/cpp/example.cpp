#include "typebridge.hpp"
#include <cstdlib>
#include <iostream>

int main() {
  const char* key = std::getenv("TYPEBRIDGE_API_KEY");
  if (!key) throw std::runtime_error("Set TYPEBRIDGE_API_KEY to an API key from Settings.");
  const char* configured_url = std::getenv("TYPEBRIDGE_API");
  const std::string base_url = configured_url ? configured_url : "http://localhost:4000/api";
  typebridge::Client client(base_url, key);
  const auto data = nlohmann::json{{"orderId", 7318}, {"total", "12345678901234567890.2500"}};
  const auto hints = nlohmann::json{{"$.total", {{"type", "decimal"}, {"precision", 24}, {"scale", 4}}}};
  const auto encoded = client.serialize(data, "Python", hints);
  std::cout << encoded.dump(2) << '\n';
  std::cout << "Decoded: " << client.deserialize(encoded.at("envelope")).dump(2) << '\n';
}
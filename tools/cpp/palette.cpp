#include <algorithm>
#include <iomanip>
#include <iostream>
#include <regex>
#include <sstream>
#include <string>

static int clampInt(int n) { return std::max(0, std::min(255, n)); }

static std::string toHex(int r, int g, int b) {
    std::ostringstream oss;
    oss << "#" << std::uppercase << std::setfill('0') << std::hex
        << std::setw(2) << clampInt(r)
        << std::setw(2) << clampInt(g)
        << std::setw(2) << clampInt(b);
    return oss.str();
}

static std::string mixHex(int r1,int g1,int b1,int r2,int g2,int b2,double t){
    int r = static_cast<int>(r1 + (r2-r1)*t + 0.5);
    int g = static_cast<int>(g1 + (g2-g1)*t + 0.5);
    int b = static_cast<int>(b1 + (b2-b1)*t + 0.5);
    return toHex(r,g,b);
}

int main(int argc, char* argv[]) {
    if (argc < 2) {
        std::cout << "{\"error\":\"Missing hex color\"}" << std::endl;
        return 0;
    }
    std::string hex = argv[1];
    if (!hex.empty() && hex[0] == '#') hex = hex.substr(1);
    std::regex re("^[0-9a-fA-F]{6}$");
    if (!std::regex_match(hex, re)) {
        std::cout << "{\"error\":\"Invalid hex color\"}" << std::endl;
        return 0;
    }
    int r = std::stoi(hex.substr(0,2), nullptr, 16);
    int g = std::stoi(hex.substr(2,2), nullptr, 16);
    int b = std::stoi(hex.substr(4,2), nullptr, 16);
    std::string base = toHex(r,g,b);
    std::string light = mixHex(r,g,b,255,255,255,0.35);
    std::string dark  = mixHex(r,g,b,17,24,39,0.20);
    std::string deep  = mixHex(r,g,b,17,24,39,0.40);
    std::cout << "{\"palette\":[\"" << light << "\",\"" << base << "\",\"" << dark << "\",\"" << deep << "\"]}" << std::endl;
    return 0;
}

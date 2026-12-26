#include <cmath>
#include <numbers>

// Inputs in mm. xy holds 24 bolt centres. Return a status code across the C ABI.
extern "C" __declspec(dllexport) int layout(const double* p, double* xy, double* volume) {
    constexpr double pi = std::numbers::pi_v<double>;
    constexpr double gap = 1.0; // modelling clearance, not a strength criterion
    for (int i=0; i<7; ++i)
        if (!std::isfinite(p[i]) || p[i] < 1 || p[i] > 600) return 1;
    const double outer=p[0], plate=p[1], hub=p[2], rise=p[3];
    const double bore=p[4], pitch=p[5], hole=p[6], count=p[7];
    if (!(count >= 3 && count <= 24 && count == std::floor(count))) return 2;
    if ((hub-bore)/2 < gap) return 3;
    if ((pitch-hole-hub)/2 < gap) return 4;
    if ((outer-pitch-hole)/2 < gap) return 5;
    if (pitch*std::sin(pi/count)-hole < gap) return 6;
    for (int i=0; i<count; ++i) {
        const double a = 2*pi*i/count;
        xy[2*i] = pitch/2*std::cos(a);
        xy[2*i+1] = pitch/2*std::sin(a);
    }
    *volume = pi/4*((outer*outer-bore*bore-count*hole*hole)*plate +
                    (hub*hub-bore*bore)*rise);
    return 0;
}

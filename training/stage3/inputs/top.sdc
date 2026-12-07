# Teaching values. Confirm the library and tool time units before applying.
create_clock -name core_clk -period 4.000 [get_ports clk]
set_clock_uncertainty -setup 0.080 [get_clocks core_clk]
set_clock_uncertainty -hold 0.030 [get_clocks core_clk]
set data_inputs [get_ports {start addr[*] din[*]}]
set data_outputs [get_ports {dout[*] done error}]
set_input_delay -clock core_clk -max 0.400 $data_inputs
set_input_delay -clock core_clk -min 0.050 $data_inputs
set_output_delay -clock core_clk -max 0.400 $data_outputs
set_output_delay -clock core_clk -min -0.050 $data_outputs
# Define reset release recovery/removal or exceptions per the actual reset methodology.
